# 32-satysfakcja-ekranow

## Goal
Moments shared by the whole table on platform screens feel rewarding: six moments the user picked from a `game-feel` review of phase 31.

## Done when
All six work at 360x640, with reduced motion everything stands still, behaviour scripts, typecheck, tests and build pass.

## Decisions
- 32:D-01 Part of 1.17.0 (not published yet), no entry of its own (user).
- 32:D-02 Confetti only at the end of Turniej, Igrzyska and the evening, so a finale is bigger than one match. It reuses `poprawka-confetti`.
- 32:D-03 No screen shake, hit-stop, counting up or sound; Records, Profile and Setup modes get no new motion.

## Tasks
- [x] **32-01 Build the six moments** evening champion, pause before the winner, series final, 3-2-1, readiness, room code
- [x] **32-02 Check and close** `design/przebudowa/skrypt/satysfakcja.mjs`, all earlier scripts, documents

## Notes
- Everyone sees the confetti; the reward vibration is only for the champion. A reload repeats neither.
- The strength of vibrations was not judged on a phone; iPhones do not vibrate from a web page.
