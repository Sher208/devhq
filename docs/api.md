# API and integration contracts

Status — planned. Phase specifications identify the operations they need. Establish request and response schemas, authenticated actors, configuration/version requirements, error semantics and retry behavior when implementing each interface.

- Runtime adapters identify session plus capability and bind responses to the specific live request. Record the verified Herdr or provider mechanism before implementing it.
- Telegram callback IDs resolve to a backend-owned decision and are validated against the user, chat and current state.
- External callers use authenticated Fastify REST. Candidate routes in [the source brief](../plan.md#15-core-backend-architecture) are illustrative. Add only the routes required by the current phase.
- GitHub, Telegram and deployment event consumers handle duplicate or delayed delivery. See [state and recovery](architecture.md#state-and-recovery).
