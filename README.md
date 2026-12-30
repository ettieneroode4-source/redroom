# RedRoom — random video chat prototype

A starter project using Express, Socket.IO and browser WebRTC.

## Run locally

1. Install Node.js 20 or newer.
2. In this folder run `npm install`.
3. Run `npm start`.
4. Open `http://localhost:3000` in two separate browsers/devices and test matching.

Camera/microphone permissions work on `localhost`. A deployed site must use HTTPS.

## Important limitations — do not launch publicly as an adult service yet

This is a prototype, not a production-ready adult platform.

- The 18+ checkbox is self-declaration, not age verification. Add a reputable age-assurance provider and legal review before public access.
- Add human moderation, abuse escalation, rate limits, ban controls, secure report storage, and a published safety policy.
- The demo report handler only logs a report to the server console; it does not create a review system.
- Matching is in-memory and resets when the server restarts. It is not horizontally scalable.
- WebRTC uses a public STUN server only. A TURN relay is normally needed for reliable connections. TURN bandwidth can cost money.
- Add privacy notices, retention limits, data-protection controls, consent flows, and a process for urgent safety reports.
- Do not record or store video by default.
- Add stronger security controls, request validation, abuse prevention and operational monitoring before deployment.

## Gender filters

The demo supports self-selected male, female, or other profile labels and preferences for men, women, or everyone. These are user-provided labels, not verified attributes.

## Donations

The Donate link is intentionally unconfigured. Add a legitimate payment provider only after reviewing its adult-content policy and South African availability. Do not collect card details yourself.

## Deployment

Deploy the Node app to a host that supports persistent WebSocket connections. Configure:
- `PORT` (usually supplied by the host)
- `ALLOWED_ORIGIN` (your exact HTTPS site origin, if you configure CORS)
- HTTPS on the public domain

A free-tier host may sleep, impose bandwidth limits, or disallow this category of service. Check the host's current acceptable-use policy, especially its rules for adult content, before deploying.
