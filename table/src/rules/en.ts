import type { Copy } from "./types.js";
import { YATZY_VARIANTS } from "./yatzyVariants.js";

export const en: Copy = {
  ui: {
    eyebrow: "Game rules",
    minRead: "{n} min read",
    rules: "Rules",
    home: "Home",
    onThisPage: "On this page",
    quick: "The rules in 30 seconds",
    tip: "Tip",
    app: "In LOOCHKA",
    faq: "Common questions",
    others: "Rules for the other games",
    readRules: "Read the {game} rules",
    getApp: "Get the app",
    hubTitle: "Game rules",
    hubMetaTitle: "Game Rules: Backgammon, Poker, Yatzy, Rummy | LOOCHKA",
    hubDescription:
      "Clear, complete rules for backgammon, Texas Hold’em poker, Yatzy and Rummy Tiles. Learn to play in minutes, then open a table with friends.",
    hubLede: "Clear, complete rules for every game on LOOCHKA. Read them before you sit down, or open them from the table menu mid-game.",
    hubCtaTitle: "Know the rules? Open a table.",
    hubCtaBody: "Send the link to a friend and play face to face, with video and voice.",
    checked: "Rules checked against the game on 18 December 2026.",
  },
  games: {
    backgammon: {
      name: "Backgammon",
      title: "How to play backgammon",
      metaTitle: "How to Play Backgammon: Rules for Beginners | LOOCHKA",
      description:
        "Backgammon rules in plain words: setup, moving, hitting, bearing off, the doubling cube and scoring, with a diagram of the starting position.",
      lede: "Race your 15 checkers around the board and take them all off before your opponent does. Here are the full rules, in plain words.",
      facts: [["2", "players"], ["15", "checkers each"], ["20 min", "a game"]],
      figure: "The starting position. Light (cream) moves toward the bottom-right, Dark toward the top-right.",
      summary: "Race 15 checkers home and bear them off first. Hitting, the bar and the doubling cube.",
      players: "2 players",
      length: "About 20 min",
      quick: [
        ["Goal", "Bear off all 15 of your checkers first."],
        ["Move", "Each die moves one checker that many points, to an open point."],
        ["Doubles", "Move four times."],
        ["Hit", "A lone checker you land on goes to the bar and must come back in first."],
        ["Finish", "Bring all 15 into your home board, then take them off."],
      ],
      sections: [
        {
          id: "goal",
          title: "The goal",
          blocks: [
            { p: "Each player has **15 checkers**. You race them around the board, in one direction, into your **home board**, then take them off. The first player to bear off all 15 wins." },
          ],
        },
        {
          id: "setup",
          title: "Setting up",
          blocks: [
            { p: "The board has 24 narrow triangles called **points**, six in each quarter. Your home board is the last quarter on your way round. Each player starts with checkers on four points:" },
            { list: ["**2** on your 24-point, the farthest from home", "**5** on your 13-point, in the far outer board", "**3** on your 8-point", "**5** on your 6-point, inside your home board"] },
            { app: "The board is set up for you. Light moves toward the bottom-right, Dark toward the top-right." },
          ],
        },
        {
          id: "first",
          title: "Who goes first",
          blocks: [
            { p: "Each player rolls one die. The higher number goes first. If both dice match, roll again." },
            { app: "The winner of the opening roll then rolls both dice for their first turn. Tap the cup to roll." },
          ],
        },
        {
          id: "moving",
          title: "Moving checkers",
          blocks: [
            {
              steps: [
                ["Roll two dice", "Each die is a separate move. A 5 and a 3 means one checker moves 5 points and one moves 3, or one checker moves 5 and then 3."],
                ["Land only on an open point", "A point is open if it is empty, holds your own checkers, or holds just one of your opponent’s. Two or more of theirs block it."],
                ["Doubles count twice", "Roll 4 and 4 and you move four times 4."],
                ["Use both dice if you can", "If only one die can be played, play it. If either can but not both, play the higher one. If neither can, your turn passes."],
              ],
            },
            { tip: "Two of your checkers on a point make it safe. A row of these blocks your opponent." },
          ],
        },
        {
          id: "hitting",
          title: "Hitting and the bar",
          blocks: [
            { p: "A single checker alone on a point is a **blot**. Land on it and you **hit** it: it goes to the **bar** in the middle of the board." },
            { p: "A player with a checker on the bar must bring it back in first, into the opponent’s home board, on the point that matches a die. If both numbers are blocked, the whole turn is lost." },
          ],
        },
        {
          id: "bearing-off",
          title: "Bearing off",
          blocks: [
            { p: "Once all 15 of your checkers are in your home board, you can take them off. A 4 bears off a checker from the 4-point. You can also use a die to move inside the home board instead." },
            { p: "If the die is higher than your farthest checker, bear off from your highest point. If one of your checkers is hit while you bear off, it must come all the way home before you bear off again." },
          ],
        },
        {
          id: "cube",
          title: "The doubling cube",
          blocks: [
            { p: "The cube raises the stake. At the start of your turn, before you roll, you may offer to double." },
            { list: ["**Accept:** the game goes on at twice the stake, and your opponent now owns the cube. Only they can double next.", "**Decline:** they give up and lose at the current stake."] },
            { p: "The cube goes 2, 4, 8, 16, 32, 64." },
          ],
        },
        {
          id: "scoring",
          title: "Winning and scoring",
          blocks: [
            {
              table: {
                caption: "Points won, before the cube",
                head: ["Result", "When it happens", "Points"],
                rows: [
                  ["Single game", "The loser has borne off at least one checker", "1"],
                  ["Gammon", "The loser has not borne off any checker", "2"],
                  ["Backgammon", "No checker off, and one still on the bar or in the winner’s home board", "3"],
                ],
              },
            },
            { p: "Multiply by the number on the doubling cube. A gammon with the cube on 4 is worth 8." },
          ],
        },
      ],
      faq: [
        ["Can I skip a move I don’t like?", "No. If a move is legal you must play it, even when it hurts your position."],
        ["What happens when I can’t move?", "Your turn passes, and the dice go to your opponent."],
        ["Who can double first?", "Either player, at the start of their own turn, while the cube is in the middle."],
        ["Is backgammon luck or skill?", "Both. The dice decide each roll, but a better player wins far more often over many games."],
        ["Is LOOCHKA played for money?", "No. Chips and points only keep score between friends."],
      ],
      cta: "Open a backgammon table",
    },
    poker: {
      name: "Texas Hold’em poker",
      title: "How to play Texas Hold’em poker",
      metaTitle: "Texas Hold’em Poker Rules and Hand Rankings | LOOCHKA",
      description:
        "No-limit Texas Hold’em rules in plain words: blinds, the four betting rounds, all-in and side pots, the showdown and every poker hand ranking.",
      lede: "Two private cards, five shared ones, four rounds of betting. Make the best five-card hand, or make everyone else fold.",
      facts: [["2–9", "players"], ["2 + 5", "cards"], ["3 min", "a hand"]],
      figure: "Your two private cards, and the five shared cards on the table. Together: a straight, eight to queen.",
      summary: "Two private cards, five shared ones, four betting rounds. Hand rankings from high card to royal flush.",
      players: "2–9 players",
      length: "About 3 min a hand",
      quick: [
        ["Goal", "Win chips: show the best hand, or be the last one in."],
        ["Cards", "Two of your own, plus five shared cards for everyone."],
        ["Betting", "Four rounds. Fold, check, call, bet or raise."],
        ["No limit", "You can bet all your chips at any time."],
        ["Showdown", "The best five of your seven cards wins the pot."],
      ],
      sections: [
        {
          id: "goal",
          title: "The goal",
          blocks: [
            { p: "Win the chips in the middle, called the **pot**. There are two ways: have the best five-card hand when the cards are shown, or bet so that everyone else **folds** and gives up the hand." },
          ],
        },
        {
          id: "blinds",
          title: "Seats, dealer and blinds",
          blocks: [
            { p: "Up to nine players sit at the table. One seat holds the **dealer button**, which moves one seat to the left after every hand." },
            { p: "Before any cards are dealt, the two players to the left of the button put in forced bets called **blinds**. The **small blind** goes first, then the **big blind**, which is twice as much." },
            { app: "The table admin sets the blinds. A change made during a hand starts with the next one." },
          ],
        },
        {
          id: "rounds",
          title: "Dealing and the four betting rounds",
          blocks: [
            {
              steps: [
                ["Pre-flop", "Everyone gets two private cards, face down. Betting starts with the player left of the big blind."],
                ["The flop", "Three shared cards are turned face up in the middle. Another round of betting, starting left of the button."],
                ["The turn", "A fourth shared card, and another round of betting."],
                ["The river", "The fifth and last shared card, and a final round of betting."],
              ],
            },
          ],
        },
        {
          id: "actions",
          title: "What you can do on your turn",
          blocks: [
            { list: ["**Fold:** give up your cards and anything you have bet this hand.", "**Check:** pass without betting, when nobody has bet in this round.", "**Call:** put in enough to match the biggest bet.", "**Bet:** put in the first chips of the round.", "**Raise:** put in more than the biggest bet, so the others must match it."] },
            { p: "A round ends when everyone still in has put in the same amount, or everyone else has folded." },
          ],
        },
        {
          id: "no-limit",
          title: "No-limit betting, all-in and side pots",
          blocks: [
            { p: "In **no-limit** Hold’em you can bet any amount, up to every chip in front of you. The smallest bet is the big blind, and a raise must be at least as big as the bet or raise before it." },
            { p: "Putting in all your chips is going **all-in**. You can still win the part of the pot you matched. Bets above that go into a **side pot**, played for only by the players who put chips in it." },
          ],
        },
        {
          id: "showdown",
          title: "The showdown",
          blocks: [
            { p: "If two or more players are left after the river, the cards are shown. Each player makes the best five-card hand from their two cards and the five on the table. You can use both of your cards, one, or none." },
            { p: "The best hand wins the pot. Equal hands split it. Suits never rank: a heart flush and a spade flush of the same cards tie." },
          ],
        },
        {
          id: "hands",
          title: "Poker hand rankings",
          blocks: [
            {
              table: {
                caption: "From strongest to weakest",
                head: ["Hand", "What it is", "Example"],
                rows: [
                  ["Royal flush", "Ace, king, queen, jack and ten of one suit", "A♠ K♠ Q♠ J♠ 10♠"],
                  ["Straight flush", "Five in a row, all one suit", "9♥ 8♥ 7♥ 6♥ 5♥"],
                  ["Four of a kind", "Four cards of one rank", "Q♣ Q♦ Q♥ Q♠ 7♦"],
                  ["Full house", "Three of one rank and two of another", "8♠ 8♦ 8♥ K♣ K♠"],
                  ["Flush", "Five cards of one suit, not in a row", "A♦ J♦ 9♦ 6♦ 2♦"],
                  ["Straight", "Five in a row, mixed suits", "10♣ 9♦ 8♠ 7♥ 6♣"],
                  ["Three of a kind", "Three cards of one rank", "5♥ 5♣ 5♠ K♦ 2♣"],
                  ["Two pair", "Two pairs of different ranks", "J♠ J♥ 4♦ 4♣ A♠"],
                  ["One pair", "Two cards of one rank", "10♥ 10♠ K♣ 7♦ 3♠"],
                  ["High card", "None of the above. The highest card counts", "A♣ Q♦ 9♠ 6♥ 3♣"],
                ],
              },
            },
            { tip: "When two hands are the same kind, the higher cards win. Two pairs of kings: the next card, the kicker, decides." },
          ],
        },
        {
          id: "chips",
          title: "Chips, buy-ins and rebuys",
          blocks: [
            { p: "You choose your buy-in when you sit down. The table admin decides whether players may buy more chips at any time, only once they have run out, or not at all." },
            { app: "Buy more chips from the table menu, when the table allows it. Chips are for the game. They aren’t money." },
          ],
        },
      ],
      faq: [
        ["Does an ace count low?", "Yes, in one hand: the straight A-2-3-4-5. Everywhere else the ace is the highest card."],
        ["What if two players have the same hand?", "The higher cards decide, card by card. If all five cards match in rank, the pot is split."],
        ["Can I check after someone has bet?", "No. Once there is a bet in the round, you must call, raise or fold."],
        ["Do I have to show my cards?", "Only at the showdown. If everyone else folds, you win without showing."],
        ["Is LOOCHKA poker played for money?", "No. Chips are for the game, and nothing can be cashed out."],
      ],
      cta: "Open a poker table",
    },
    yatzy: {
      name: "Yatzy",
      title: "How to play Yatzy",
      metaTitle: "How to Play Yatzy: Rules, Scorecard and Bonuses | LOOCHKA",
      description:
        "Yatzy rules in plain words: three rolls a turn, the 13 scorecard boxes, the 35-point bonus at 63, the Yatzy box and the 100-point bonus.",
      lede: "Roll five dice up to three times a turn, then score them in one of 13 boxes. After 13 rounds, the highest total wins.",
      facts: [["1–6", "players"], ["5", "dice"], ["13", "rounds"]],
      figure: "Five dice in a row, two to six: a large straight, worth 40.",
      summary: "Roll five dice up to three times a turn and fill 13 boxes. Bonus at 63, and 100 for every extra Yatzy.",
      players: "1–6 players",
      length: "About 25 min",
      quick: [
        ["Turn", "Roll up to three times. Keep any dice between rolls."],
        ["Score", "Write the dice in one empty box, even for 0."],
        ["Top", "63 or more in the top six boxes adds 35."],
        ["Yatzy", "Five of a kind is a Yatzy: 50, and every extra one 100."],
        ["End", "After 13 rounds the highest total wins."],
      ],
      sections: [
        {
          id: "goal",
          title: "The goal",
          blocks: [
            { p: "Each player has a scorecard with **13 boxes**. Every turn you fill one of them. When every box is full, the player with the highest total wins. Equal totals share the win." },
          ],
        },
        {
          id: "turn",
          title: "Your turn",
          blocks: [
            {
              steps: [
                ["Roll all five dice", "That is your first roll."],
                ["Keep what you like", "Set aside any dice you want to keep, and roll the rest again. You can do this twice, for three rolls in all. You can stop early."],
                ["Score in one box", "Pick one empty box for the dice you ended with. If they don’t fit, you still fill a box, with 0."],
              ],
            },
            { app: "Tap a die to keep it, and tap it again to let it go. The scorecard shows what each box would score." },
          ],
        },
        {
          id: "top",
          title: "The top section",
          blocks: [
            { p: "Six boxes, one for each number. Each counts only the dice that show its number. Three fours in the Fours box score 12." },
            { p: "If your top six boxes add up to **63 or more**, you get a **35-point bonus**. That is three of each number." },
          ],
        },
        {
          id: "bottom",
          title: "The bottom section",
          blocks: [
            {
              table: {
                caption: "What each box needs, and what it scores",
                head: ["Box", "Needs", "Scores"],
                rows: [
                  ["Three of a kind", "At least three dice the same", "All five dice"],
                  ["Four of a kind", "At least four dice the same", "All five dice"],
                  ["Full house", "Three of one number and two of another", "25"],
                  ["Small straight", "Four numbers in a row", "30"],
                  ["Large straight", "Five numbers in a row", "40"],
                  ["Yatzy", "All five dice the same", "50"],
                  ["Chance", "Anything", "All five dice"],
                ],
              },
            },
          ],
        },
        {
          id: "five",
          title: "Yatzy bonus and joker",
          blocks: [
            { p: "Roll another Yatzy after your Yatzy box holds 50, and you earn a **100-point bonus**, every time." },
            { p: "Once that box is filled, with 50 or with 0, a Yatzy also works as a **joker**: it can fill Full house, Small straight or Large straight for their full score." },
          ],
        },
        {
          id: "end",
          title: "End of the game",
          blocks: [
            { p: "After 13 rounds every box is full. Add the top boxes, the 35 bonus if you made it, the bottom boxes and any 100-point bonuses. The highest total wins." },
            { tip: "Fill the Chance or a box you can spare with a bad roll early, and keep the big boxes open for later." },
          ],
        },
      ],
      faq: [
        ["Is this Yatzy or Yahtzee?", "LOOCHKA’s Yatzy uses the scorecard many people know as Yahtzee: full house 25, straights 30 and 40, Yatzy 50 and the bonuses."],
        ["Do I have to use all three rolls?", "No. You can score after the first or second roll."],
        ["Can I score 0 on purpose?", "Yes. Sometimes it is the best place for a poor roll."],
        ["Can I keep dice from an earlier roll?", "Yes. Dice you keep stay kept until you let them go or score."],
        ["Can I play alone?", "Yes. A Yatzy table works with one player up to six."],
      ],
      cta: "Open a Yatzy table",
    },
    "scandinavian-yatzy": YATZY_VARIANTS.en.sc,
    "maxi-yatzy": YATZY_VARIANTS.en.maxi,
    "rummy-tiles": {
      name: "Rummy Tiles",
      title: "How to play Rummy Tiles",
      metaTitle: "How to Play Rummy Tiles: Rules, Runs and Groups | LOOCHKA",
      description:
        "Rummy tile game rules in plain words: 14 tiles each, runs and groups, the 30-point first play, jokers, rearranging the table and scoring.",
      lede: "Build runs and groups from your 14 tiles, rearrange the table as you like, and be the first to empty your rack.",
      facts: [["2–4", "players"], ["14", "tiles each"], ["30 min", "a game"]],
      figure: "A run: four, five, six and seven in red. A group: three nines, each in another colour.",
      summary: "Build runs and groups from your 14 tiles. Your first play must be worth 30. Empty your rack to win.",
      players: "2–4 players",
      length: "About 30 min",
      quick: [
        ["Turn", "Play tiles from your rack, or draw one."],
        ["Sets", "A run of one colour, or a group of one number."],
        ["First", "Your first play must be worth 30 from your own tiles."],
        ["Table", "After that, move any tile on the table, if every set ends up good."],
        ["Win", "Be first to empty your rack."],
      ],
      sections: [
        {
          id: "goal",
          title: "The goal",
          blocks: [{ p: "Get rid of every tile on your rack by laying them on the table in valid **sets**. The first player with an empty rack wins." }],
        },
        {
          id: "tiles",
          title: "The tiles and setting up",
          blocks: [
            { p: "There are **106 tiles**: the numbers 1 to 13 in four colours, red, blue, orange and black, two of each, plus **two jokers**." },
            { p: "Each player gets **14 tiles** on a rack only they can see. The rest stay face down as the pool. A random player starts, and turns go round the table." },
          ],
        },
        {
          id: "sets",
          title: "Runs and groups",
          blocks: [
            {
              table: {
                caption: "Every set on the table must be one of these",
                head: ["Set", "Rule", "Example"],
                rows: [
                  ["Run", "Three or more numbers in a row, all one colour. 13 doesn’t go round to 1", "Red 4 5 6 7"],
                  ["Group", "Three or four tiles of one number, each a different colour", "9 in blue, red and black"],
                  ["Joker", "Stands for any tile a set needs", "Blue 3 ★ 5"],
                ],
              },
            },
          ],
        },
        {
          id: "turn",
          title: "Your turn",
          blocks: [
            {
              steps: [
                ["Play, or draw", "Lay down one or more tiles from your rack, or draw one tile from the pool. Drawing ends your turn."],
                ["Keep the table good", "When you finish, every set on the table must be a valid run or group."],
              ],
            },
          ],
        },
        {
          id: "first",
          title: "Your first play: 30 points",
          blocks: [
            { p: "Your first play must be made only from tiles on your own rack, and the sets you lay down must add up to **at least 30**. Each tile counts its number. A joker counts as the tile it stands for." },
            { p: "Until you have made it, you can’t touch the sets already on the table." },
          ],
        },
        {
          id: "rearrange",
          title: "Rearranging the table",
          blocks: [
            { p: "After your first play, the whole table is yours to work with. Split a run, add to a group, move tiles from one set to another, and build new sets with tiles from your rack." },
            { list: ["You must add at least one tile from your rack.", "Every set must be good when you finish.", "Tiles on the table never go back to a rack."] },
            { tip: "Look for a long run you can split in two to make room for one of your tiles." },
          ],
        },
        {
          id: "scoring",
          title: "Ending and scoring",
          blocks: [
            { p: "The first player to empty their rack wins. Every other player loses the value of the tiles still on their rack, and the winner gets all of it. A joker left on a rack costs **30**." },
            { p: "If the pool runs out, a player who can’t play passes. If nobody can play for a whole round, the player with the lowest rack wins." },
          ],
        },
      ],
      faq: [
        ["Is Rummy Tiles the same as Rummikub?", "It is the classic rummy tile game played with the same kind of tiles: numbers 1 to 13 in four colours and two jokers."],
        ["Can I use table tiles in my first play?", "No. The first 30 points must come from your own rack, without changing the table."],
        ["Can a run go 12, 13, 1?", "No. Runs stop at 13."],
        ["Can a group have two tiles of the same colour?", "No. Every tile in a group must be a different colour."],
        ["What happens when the pool is empty?", "If you can’t play, you pass. A whole round of passes ends the game, and the lowest rack wins."],
      ],
      cta: "Open a Rummy Tiles table",
    },
  },
};
