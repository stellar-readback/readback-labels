# Security Policy

Please do not open a public issue for a security problem.

## Reporting a Vulnerability

Report security vulnerabilities privately through GitHub Security Advisories:

- https://github.com/stellar-readback/readback-labels/security/advisories/new

Only the maintainers can see private advisories. Include what you found, steps to reproduce, and the possible impact. Never put a real secret key in a report.

## Disclosure and Response Policy

- We acknowledge private vulnerability reports within 7 days.
- We coordinate disclosure and publish a security advisory after a fix is released (targeting a 90-day disclosure window).
- Only the newest version receives security fixes. No outside audit of this project exists.

## Scope

Problems that are important here:

- a misleading label file, wrong token reference, or incorrect `auth` path
- a review record whose build evidence does not match the on-chain contract Wasm
- a check script bypass that allows malformed descriptors or unverified `auth` entries
