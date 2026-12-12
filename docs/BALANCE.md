# Combat tuning notes

This revision deliberately changes contact opportunities while preserving startup and existing total recovery. Active windows range from 25 to 66.7 ms at 120 Hz. Whiffs remain punishable after those windows. Each attack hits once.

Counter-hits multiply unblocked damage by 1.2 and extend stun by 100 ms. Guard loses 12 points to light, 52 to Rage, and 29 to other attacks, regenerating at neutral. Guard breaks add 250 ms stun. Combo scaling reaches a 45% floor.

These are initial tuning assumptions. Automated checks prove reproducible behavior, not competitive fairness. Matchup win rates and target-device input delay remain unmeasured.
