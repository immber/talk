import { Environment } from "relay-runtime";

import { readAuthOpenerOrigin } from "coral-auth/helpers/authOpenerOrigin";
import { handOffAccessToken } from "coral-framework/lib/auth/handoff";
import { CoralContext } from "coral-framework/lib/bootstrap";
import { createMutation } from "coral-framework/lib/relay";

export interface CompleteAccountInput {
  accessToken: string;
}

export async function commit(
  environment: Environment,
  input: CompleteAccountInput,
  { postMessage, window, rest, sessionStorage }: CoralContext
) {
  const opener = window.opener as Window | null | undefined;

  if (opener) {
    const targetOrigin = await readAuthOpenerOrigin(sessionStorage);
    // Never post the access token with targetOrigin "*". If the opener origin
    // was not validated by the server, keep the popup open and do not send.
    if (!targetOrigin) {
      return;
    }

    postMessage.send("setAccessToken", input.accessToken, opener, targetOrigin);
  } else {
    // A sign in page we visited cut this popup off from the page that opened
    // it, so pass the token to that page through the server instead.
    await handOffAccessToken(rest, sessionStorage, input.accessToken);
  }

  window.close();
}

const CompleteAccountMutation = createMutation("completeAccount", commit);

export default CompleteAccountMutation;
