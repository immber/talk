import { act, render, waitFor } from "@testing-library/react";
import React from "react";
import sinon from "sinon";

import { CoralContextProvider } from "coral-framework/lib/bootstrap";
import { createContext } from "coral-stream/test/create";

import OnAuthHandoff from "./OnAuthHandoff";

const CORAL_ORIGIN = "https://coral.example";
const ID = "A".repeat(43);

function setup() {
  const { context } = createContext({});
  context.rootURL = CORAL_ORIGIN;
  const fetchStub = sinon
    .stub(context.rest, "fetch")
    .resolves({ token: "access-token" });

  render(
    <CoralContextProvider value={context}>
      <OnAuthHandoff />
    </CoralContextProvider>
  );

  return { context, fetchStub };
}

async function announce(value: unknown, origin: string) {
  await act(async () => {
    // eslint-disable-next-line no-restricted-globals
    window.dispatchEvent(
      new MessageEvent("message", {
        data: { name: "authHandoffStarted", value, scope: "coral" },
        origin,
      })
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

it("picks up the token for an ID sent by Coral's popup", async () => {
  const { context, fetchStub } = setup();
  await announce(ID, CORAL_ORIGIN);

  expect(fetchStub.calledOnce).toBe(true);
  expect(fetchStub.firstCall.args[0]).toBe(`/auth/handoff/${ID}`);
  await waitFor(() =>
    expect((context.clearSession as sinon.SinonStub).called).toBe(true)
  );
  expect((context.clearSession as sinon.SinonStub).firstCall.args[0]).toBe(
    "access-token"
  );
});

it.each(["https://evil.example", "https://coral.example.evil.example", ""])(
  "ignores an ID sent from %p",
  async (origin) => {
    const { context, fetchStub } = setup();
    await announce(ID, origin);

    expect(fetchStub.called).toBe(false);
    expect((context.clearSession as sinon.SinonStub).called).toBe(false);
  }
);
