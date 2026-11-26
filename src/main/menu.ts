import { app, BrowserWindow, ipc, Menu, MenuItem, MenuWithRole } from '@mobrowser/api';
import * as process from 'node:process';
import { FeedbackRequest } from './gen/feedback';
import { FeedbackEventsServiceDescriptor, FeedbackServiceDescriptor } from './gen/ipc_service';
import { sendFeedback, settings } from './drover';

// Keep in sync with the form's maxlength in src/renderer/index.html.
const MAX_FEEDBACK_LENGTH = 5000;

const feedbackEvents = ipc.registerService(FeedbackEventsServiceDescriptor);

ipc.registerService(FeedbackServiceDescriptor, {
  async SendFeedback(request: FeedbackRequest) {
    const text = request.text.trim().slice(0, MAX_FEEDBACK_LENGTH);
    if (!text) return { status: 'failed' };
    return { status: await sendFeedback(settings, text) };
  },
})

/** Sets up the app menu for the given window, with "Send feedback" in the Help menu. */
export function setUpMenu(win: BrowserWindow) {
  // Without the Drover settings (development builds) feedback can't be sent,
  // so keep the default menu that has no "Send feedback" item.
  if (!settings) return;

  const helpMenu = new MenuWithRole({
    role: 'helpMenu',
    items: [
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
    app.setMenu(new Menu({
      items: [
        new MenuWithRole({
          role: 'macAppMenu',
          items: ['macHideApp', 'macHideOthers', 'macShowAll', 'separator', 'quit'],
        }),
        new MenuWithRole({ role: 'fileMenu', items: ['closeWindow'] }),
        editMenu,
        new MenuWithRole({
          role: 'viewMenu',
          items: ['reload', 'separator', 'zoomReset', 'zoomIn', 'zoomOut', 'separator', 'fullScreen'],
        }),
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
