# Phase 03: Draw Engine

Implement the LuckyFish draw engine and reveal flow.

Requirements:
- compute eligibility from entrant state and draw settings
- exclude removed entrants
- optionally exclude previous winners
- optionally require present entrants
- draw winners securely before the reveal animation starts
- log audit entries for every completed draw
- support redraw with reason in the next iteration

Done when:
- the operator can trigger a draw
- the system stores winners separately from entrants
- reveal timing is configurable
- audit history reflects the draw
