# Virtual wallet top-up

## Intent

Finish the existing educational top-up endpoint without implying real money movement.

## Goals

- Publish `POST /api/v1/wallet/top-up` as implemented.
- Document its existing wallet-balance response shape without changing JSON values.
- Document that it only simulates a top-up.
- Test the response and transaction record.

## Non-goals

- Add a payment provider, real settlement, or payment callbacks.
- Change balance, transaction, or authorization behavior.
- Implement other pending endpoints.

## Constraints

- Reuse `WalletService.top_up` and the existing positive-amount request schema.
- Preserve the current endpoint path and status code.
- Keep the API route count at 48.

## Approaches

- Expose the existing virtual top-up as a documented mock. Chosen: smallest complete slice;
  its service and integration test already exist.
- Add real payment processing. Rejected: no provider exists and this exceeds the request.
- Implement another pending route. Rejected: requires more new behavior.

## Decisions

- The endpoint remains an educational simulation; it does not charge or move real funds.
- Success returns the updated wallet: `total`, `held`, and `available`.

## Builder scope

Declare the response schema without runtime coercion, remove the stale implementation marker,
update API docs, and strengthen the focused endpoint test.
