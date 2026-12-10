import { app, BrowserWindow, ipc, Menu, MenuItem, MenuItemRole, MenuWithRole } from '@mobrowser/api';
import * as process from 'node:process';
import { FeedbackRequest } from './gen/feedback';
import { FeedbackEventsServiceDescriptor, FeedbackServiceDescriptor } from './gen/ipc_service';
import { FeedbackCategory, sendFeedback } from './feedback';
import { forgetAttachments, pickFiles, readAttachments } from './attachments';
import { checkForUpdatesMenuItem } from './updates';

// Keep in sync with the form's maxlength attributes in src/renderer/index.html.
const MAX_TEXT_LENGTH = 5000;
const MAX_EMAIL_LENGTH = 254;
const CATEGORIES: readonly string[] = ['bug', 'feature', 'question', 'other'] satisfies FeedbackCategory[];

const feedbackEvents = ipc.registerService(FeedbackEventsServiceDescriptor);

/** Sets up the app menu for the given window, with "Send feedback" in the Help menu. */
export function setUpMenu(win: BrowserWindow) {
  ipc.registerService(FeedbackServiceDescriptor, {
    async SendFeedback(request: FeedbackRequest) {
      const text = request.text.trim().slice(0, MAX_TEXT_LENGTH);
      if (!text) return { accepted: false, filesFailed: false, problem: '' };
      // Files stay picked until the feedback is sent, so a refusal can be retried.
      const attachments = await readAttachments(request.fileIds);
      if (typeof attachments === 'string') return { accepted: false, filesFailed: false, problem: attachments };
      const outcome = await sendFeedback({
        text,
        category: CATEGORIES.includes(request.category) ? request.category as FeedbackCategory : undefined,
        email: request.email.trim().slice(0, MAX_EMAIL_LENGTH),
        // Only app state that helps to understand a report; nothing personal.
        data: {
          theme: app.theme,
          windowSize: `${win.size.width}x${win.size.height}`,
        },
        attachments: attachments.length > 0 ? attachments : undefined,
      });
      if (outcome.accepted) forgetAttachments(request.fileIds);
      return { ...outcome, problem: '' };
    },
    async PickFiles() {
      return { files: await pickFiles(win) };
    },
  })

  // Empty in builds made outside Drover releases, so no update control shows.
  const updateItem = checkForUpdatesMenuItem(win);
  const helpMenu = new MenuWithRole({
    role: 'helpMenu',
    items: [
      ...(updateItem ? [updateItem, 'separator' as const] : []),
      new MenuItem({
        id: 'sendFeedback',
        label: 'Send feedback…',
        action: () => {
          win.show();
          feedbackEvents.OnOpenFeedback({});
        },
      }),
    ],
  })
  const editMenu = new MenuWithRole({
    role: 'editMenu',
    items: ['undo', 'redo', 'separator', 'cut', 'copy', 'paste', 'pasteAndMatchStyle', 'delete', 'selectAll'],
  })

  if (process.platform === 'darwin') {
    // The macOS menu belongs to the app and replaces the default one, so
    // recreate the standard menus around the Help menu.
    const viewItems: MenuItemRole[] = ['reload', 'separator', 'zoomReset', 'zoomIn', 'zoomOut', 'separator', 'fullScreen'];
    // Like the default menu, offer the developer tools only in development.
    if (!app.packaged) viewItems.push('separator', 'viewSource', 'devTools');
    app.setMenu(new Menu({
      items: [
        new MenuWithRole({
          role: 'macAppMenu',
          items: [
            ...(updateItem ? [updateItem, 'separator' as const] : []),
            'macHideApp', 'macHideOthers', 'macShowAll', 'separator', 'quit',
          ],
        }),
        new MenuWithRole({ role: 'fileMenu', items: ['closeWindow'] }),
        editMenu,
        new MenuWithRole({ role: 'viewMenu', items: viewItems }),
        new MenuWithRole({ role: 'windowMenu', items: ['minimizeWindow', 'maximizeWindow'] }),
        helpMenu,
      ],
    }))
  } else {
    win.setMenu(new Menu({
      items: [
        new MenuWithRole({ role: 'fileMenu', items: ['closeWindow'] }),
        editMenu,
        helpMenu,
      ],
    }))
  }
}
