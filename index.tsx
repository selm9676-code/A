/**
 * DoubleTapDelete
 *
 * Double-tap a message YOU sent to delete it instantly — no long-press
 * menu, no confirmation dialog. Never touches messages from other users.
 *
 * Built against the Vendetta/Bunny/Kettu/ShiggyCord plugin API — this whole
 * fork family shares the same @vendetta/* module namespace.
 */

import { findByProps, findByStoreName } from "@vendetta/metro";
import { instead } from "@vendetta/patcher";

// How long (ms) between taps still counts as a "double tap"
const DOUBLE_TAP_MS = 300;

let lastTap: { messageId: string | null; time: number } = {
  messageId: null,
  time: 0,
};

let unpatch: (() => void) | undefined;

export const onLoad = () => {
  const MessageActions = findByProps("deleteMessage", "sendMessage");
  const UserStore = findByStoreName("UserStore");

  // NOTE: this is the one part that can vary between Discord versions and
  // between forks (Bunny vs Kettu vs ShiggyCord). "onPressMessage" is the
  // common name for the function that fires when a message bubble is
  // tapped. If the plugin loads fine but double-tapping does nothing, use
  // the mod's built-in element/React inspector on a message bubble to find
  // the real prop name and swap it in below.
  const MessagePress = findByProps("onPressMessage");

  if (!MessagePress || !MessageActions || !UserStore) {
    console.log(
      "[DoubleTapDelete] Couldn't resolve a required module — see the comment above this line."
    );
    return;
  }

  unpatch = instead(
    "onPressMessage",
    MessagePress,
    (args: any[], orig: (...a: any[]) => any) => {
      const message = args?.[0]?.message ?? args?.[0];
      if (!message?.id || !message?.channel_id) return orig(...args);

      const me = UserStore.getCurrentUser();
      // Safety check: only ever delete messages YOU authored
      if (!me || message.author?.id !== me.id) return orig(...args);

      const now = Date.now();
      const isDoubleTap =
        lastTap.messageId === message.id &&
        now - lastTap.time < DOUBLE_TAP_MS;

      if (isDoubleTap) {
        lastTap = { messageId: null, time: 0 };
        MessageActions.deleteMessage(message.channel_id, message.id);
        return; // swallow the tap, don't run the normal press behavior too
      }

      lastTap = { messageId: message.id, time: now };
      return orig(...args);
    }
  );
};

export const onUnload = () => {
  unpatch?.();
};
