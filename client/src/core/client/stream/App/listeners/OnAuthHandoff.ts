import { FunctionComponent, useEffect } from "react";

import isLoggedIn from "coral-framework/helpers/isLoggedIn";
import {
  AUTH_HANDOFF_STARTED,
  waitForAuthHandoff,
} from "coral-framework/lib/auth/handoff";
import { useCoralContext } from "coral-framework/lib/bootstrap";
import { useMutation } from "coral-framework/lib/relay";
import { SetAccessTokenMutation } from "coral-framework/mutations";
import { SignedInEvent } from "coral-stream/events";

/**
 * OnAuthHandoff picks up the access token from a sign in popup that lost
 * window.opener (which happens when a sign in page it visited sends
 * `Cross-Origin-Opener-Policy: same-origin`, as bsky.social does), through the
 * server.
 *
 * It does nothing until the popup says it's leaving for a sign in provider,
 * then makes a single request that waits for the token. It lives at the app
 * level so it keeps waiting however the rest of the stream re-renders.
 */
const OnAuthHandoff: FunctionComponent = () => {
  const { rest, rootURL, window, postMessage, eventEmitter, relayEnvironment } =
    useCoralContext();
  const setAccessToken = useMutation(SetAccessTokenMutation);

  useEffect(() => {
    const coralOrigin = new URL(rootURL, window.location.href).origin;
    let stopWaiting: (() => void) | null = null;

    const stopListening = postMessage.on(
      AUTH_HANDOFF_STARTED,
      (id: unknown, _name, event) => {
        // Only accept an ID from Coral's own popup. Any other site could send
        // one that signs this user in to someone else's account.
        if (typeof id !== "string" || !id || event.origin !== coralOrigin) {
          return;
        }
        if (isLoggedIn(relayEnvironment)) {
          return;
        }

        if (stopWaiting) {
          stopWaiting();
        }
        stopWaiting = waitForAuthHandoff(rest, id, (accessToken) => {
          void setAccessToken({ accessToken, refresh: false });
          SignedInEvent.emit(eventEmitter);
        });
      }
    );

    return () => {
      stopListening();
      if (stopWaiting) {
        stopWaiting();
      }
    };
  }, [
    postMessage,
    rest,
    rootURL,
    window,
    setAccessToken,
    eventEmitter,
    relayEnvironment,
  ]);

  return null;
};

export default OnAuthHandoff;
