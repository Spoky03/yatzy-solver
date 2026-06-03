# Yatzy solver webapp

App that calculates best move

## Tech stack 
- Vite 8, React, TypeScript, Tailwind CSS, shadcn/ui

**Node.js:** Vite 8 requires **20.19+** or **22.12+**. Use [nvm](https://github.com/nvm-sh/nvm): `nvm use` (reads `.nvmrc`).

## Run locally

```bash
nvm use   # optional, if using nvm
npm install
npm run dev
```

Open the URL shown in the terminal (default `http://localhost:5173`).

## Usage

1. Set your five dice (or use **Randomize** / **Roll dice**).
2. Mark which roll you are on (1–3) via **Roll dice** / **New turn**.
3. Fill the scorecard as you play; previews show possible scores for open categories.
4. The **Best move** panel recommends which dice to keep (rolls 1–2) or which category to score (roll 3).



## Yatzy game description 
Players take turns rolling five dice. After each roll, the player chooses which dice to keep, and which to reroll. A player may reroll some or all of the dice up to two times on a turn. The player must put a score or zero into a score box each turn. The game ends when all score boxes are used. The player with the highest total score wins the game.

## The following combinations earn points:
### Upper Section:
- Ones: The sum of all dice showing one pip.
- Twos: The sum of all dice showing two pips.
- Threes: The sum of all dice showing three pips.
- Fours: The sum of all dice showing four pips.
- Fives: The sum of all dice showing five pips.
- Sixes: The sum of all dice showing six pips.
- If a player manages to score at least 63 points (an average of three of each number) in the upper section, they are awarded a bonus of 35 points.

### Lower Section:
- One Pair: Two dice showing the same number. Score: Sum of those two dice.
- Two Pairs: Two different pairs of dice. Score: Sum of dice in those two pairs.
- Three of a Kind: Three dice showing the same number. Score: Sum of those three dice.
- Four of a Kind: Four dice with the same number. Score: Sum of those four dice.
- Small Straight: Four dice in order. Score: 30
- Large Straight: All dice in order. Score: 40
- Full House: Any set of three combined with a different pair. Score: Sum of all the dice.
- Yatzy: All five dice with the same number. Score: 50 points.
- Chance: Any combination of dice. Score: Sum of all the dice.
