"use strict";

// Static HTML for the /instructions page. Kept out of server.js so the server
// logic stays focused on routing/sockets; this file is pure content.
function renderInstructions(version) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#202020"><title>Tunny — Rules</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@600;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
:root{
  --bg:#202020;--surface-lowest:#1A1A1A;--surface-low:#242424;--surface:#2B2B2B;--surface-high:#323232;--surface-highest:#3B3B3B;
  --on-surface:#FFFFFF;--on-surface-variant:#CCCCCC;--outline:#8A8A8A;--outline-variant:#444444;
  --primary:#60CDFF;--on-primary:#00325B;--primary-container:#004E92;--on-primary-container:#D6EAFF;
  --secondary:#C3A6EA;--on-secondary:#3B1F63;--secondary-container:#533280;
  --error:#FF99A4;--success:#0F7B0F;--warning:#FFD08A;
}
html{scroll-behavior:smooth}
body{font-family:'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',sans-serif;background:linear-gradient(135deg,#1A1A1A 0%,#202020 48%,#353B42 100%);background-attachment:fixed;color:var(--on-surface);line-height:1.6;min-height:100vh;-webkit-font-smoothing:antialiased}
header{position:sticky;top:0;z-index:10;background:rgba(36,36,36,.88);backdrop-filter:blur(12px);border-bottom:1px solid var(--outline-variant)}
.header-inner{max-width:960px;margin:0 auto;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:6px;font-weight:600;font-size:18px;letter-spacing:-.2px}
.brand .spade{font-family:'JetBrains Mono',monospace;color:var(--primary)}
.brand .heart{font-family:'JetBrains Mono',monospace;color:var(--error)}
.back-btn{display:inline-flex;align-items:center;gap:6px;font-size:14px;font-weight:600;color:var(--on-surface);background:var(--surface-high);border:1px solid var(--outline-variant);border-radius:8px;padding:8px 14px;text-decoration:none;transition:background .12s ease-out}
.back-btn:hover{background:var(--surface-highest)}
main{max-width:960px;margin:0 auto;padding:28px 16px 48px}
.hero{padding:8px 0 24px;text-align:center}
.hero h1{font-size:clamp(30px,5vw,44px);line-height:1.08;font-weight:700;letter-spacing:-.5px;margin-bottom:10px}
.hero h1 .spade{font-family:'JetBrains Mono',monospace;color:var(--primary)}
.hero h1 .heart{font-family:'JetBrains Mono',monospace;color:var(--error)}
.sub{color:var(--on-surface-variant);font-size:16px;max-width:620px;margin:0 auto}
.quick-facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:20px auto 0;max-width:640px}
@media(min-width:640px){.quick-facts{grid-template-columns:repeat(4,minmax(0,1fr))}}
.fact{background:rgba(43,43,43,.8);border:1px solid var(--outline-variant);border-radius:12px;padding:10px 8px;text-align:center}
.fact .value{display:block;font-family:'JetBrains Mono',monospace;font-size:15px;font-weight:700;color:var(--primary);font-variant-numeric:tabular-nums}
.fact .label{display:block;font-size:11px;letter-spacing:.5px;font-weight:600;color:var(--on-surface-variant);margin-top:2px}
section.panel{background:rgba(43,43,43,.8);backdrop-filter:blur(12px);border:1px solid var(--outline-variant);border-radius:12px;padding:20px;margin-bottom:16px;box-shadow:0 4px 16px rgba(0,0,0,.22)}
@media(min-width:768px){section.panel{padding:24px}}
h2{font-size:20px;line-height:1.25;font-weight:600;letter-spacing:-.1px;color:var(--on-surface);margin:0 0 12px;padding-bottom:8px;border-bottom:1px solid var(--outline-variant)}
h2:not(:first-child){margin-top:24px}
h3{font-size:16px;font-weight:600;color:var(--primary);margin:16px 0 6px}
h3:first-of-type{margin-top:8px}
p,li{color:var(--on-surface-variant);font-size:15px;margin-bottom:8px}
p strong,li strong{color:var(--on-surface);font-weight:600}
ul{padding-left:20px;margin-bottom:12px}
li::marker{color:var(--primary)}
a.inline{color:var(--primary);text-decoration:none}
a.inline:hover{text-decoration:underline}
.card{display:inline-flex;align-items:center;justify-content:center;background:#fff;color:#0b0b0b;border-radius:4px;padding:1px 7px;font-family:'JetBrains Mono',monospace;font-weight:700;font-size:14px;box-shadow:0 1px 3px rgba(0,0,0,.3)}
.card.red{color:#c0392b}
code{font-family:'JetBrains Mono',monospace;background:var(--surface-lowest);border:1px solid var(--outline-variant);color:var(--primary);padding:1px 6px;border-radius:4px;font-size:12px}
.table-scroll{width:100%;overflow-x:auto;margin:12px 0}
table{width:100%;border-collapse:collapse;min-width:520px}
th,td{border:1px solid var(--outline-variant);padding:8px 10px;text-align:center;font-size:13px}
th{background:var(--surface-low);color:var(--on-surface);font-weight:600;letter-spacing:.3px}
td{background:rgba(26,26,26,.55);color:var(--on-surface-variant);font-family:'JetBrains Mono',monospace;font-variant-numeric:tabular-nums}
th:first-child{color:var(--primary);font-family:'JetBrains Mono',monospace}
.note{background:rgba(96,205,255,.1);border:1px solid rgba(96,205,255,.35);border-radius:8px;padding:10px 12px;font-size:14px;color:var(--on-primary-container);margin:12px 0}
.note strong{color:var(--on-surface)}
.back-bottom{display:flex;justify-content:center;margin:24px 0 8px}
.feedback{margin-top:16px;text-align:center}
.feedback .email{display:inline-block;margin-top:4px;font-family:'JetBrains Mono',monospace;font-size:13px;color:var(--primary);text-decoration:none}
.feedback .email:hover{text-decoration:underline}
footer{border-top:1px solid var(--outline-variant);background:rgba(26,26,26,.6);padding:16px}
.footer-inner{max-width:960px;margin:0 auto;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;font-size:12px;letter-spacing:.5px;font-weight:600;color:var(--on-surface-variant)}
.version{font-family:'JetBrains Mono',monospace;font-size:12px;color:var(--on-surface-variant);font-variant-numeric:tabular-nums}

@media (min-width:900px) and (max-aspect-ratio:7/10){
  .header-inner{max-width:100%;padding:2.4vw 4vw;gap:2.4vw}
  .brand{font-size:3.6vw;gap:1.2vw}
  .back-btn{font-size:2.8vw;line-height:1.3;padding:1.6vw 2.8vw;gap:1.2vw;border-radius:1.6vw}
  main{max-width:100%;padding:5.6vw 4vw 9.6vw}
  .hero{padding:1.6vw 0 4.8vw}
  .hero h1{font-size:5.4vw;line-height:1.12;letter-spacing:-.02em;margin-bottom:2vw}
  .sub{font-size:3.2vw;line-height:1.45;max-width:88vw}
  .quick-facts{grid-template-columns:repeat(2,minmax(0,1fr));gap:1.6vw;margin:4vw auto 0;max-width:92vw}
  .fact{padding:2vw 1.6vw;border-radius:2.4vw}
  .fact .value{font-size:3.2vw}
  .fact .label{font-size:2.5vw;letter-spacing:.05em;margin-top:.4vw}
  section.panel{padding:3.2vw;border-radius:2.4vw;margin-bottom:3.2vw}
  h2{font-size:3.6vw;line-height:1.25;letter-spacing:-.01em;margin:0 0 2.4vw;padding-bottom:1.6vw}
  h2:not(:first-child){margin-top:4.8vw}
  h3{font-size:3vw;line-height:1.3;margin:3.2vw 0 1.2vw}
  h3:first-of-type{margin-top:1.6vw}
  p,li{font-size:2.8vw;line-height:1.5;margin-bottom:1.6vw}
  ul{padding-left:4vw;margin-bottom:2.4vw}
  .card{font-size:2.7vw;padding:.4vw 1.4vw;border-radius:.8vw}
  code{font-size:2.5vw;padding:.2vw 1.2vw;border-radius:.8vw}
  .table-scroll{margin:2.4vw 0}
  table{min-width:56vw}
  th,td{padding:1.6vw 2vw;font-size:2.4vw}
  .note{font-size:2.6vw;line-height:1.45;padding:2vw 2.4vw;border-radius:1.6vw;margin:2.4vw 0}
  .back-bottom{margin:4.8vw 0 1.6vw}
  .feedback{margin-top:3.2vw}
  .feedback .email{font-size:2.6vw;margin-top:.8vw}
  footer{padding:3.2vw 4vw}
  .footer-inner{max-width:100%;gap:1.6vw;font-size:2.4vw;letter-spacing:.04em}
  .version{font-size:2.4vw}
}
</style></head><body>
<header>
  <div class="header-inner">
    <div class="brand"><span class="spade">♠</span><span>Tunny Club</span><span class="heart">♥</span></div>
    <a class="back-btn" href="/">← Back to Game</a>
  </div>
</header>
<main>
  <section class="hero">
    <h1><span class="spade">♠</span> How to Play <span class="heart">♥</span></h1>
    <p class="sub">A 4-player partnership trick-taking card game. Bid your hand, set the trump, and take your team to 12 points.</p>
    <div class="quick-facts">
      <div class="fact"><span class="value">24</span><span class="label">Cards (J–Q)</span></div>
      <div class="fact"><span class="value">300</span><span class="label">Total HCP</span></div>
      <div class="fact"><span class="value">50–200</span><span class="label">Bid range</span></div>
      <div class="fact"><span class="value">12 pts</span><span class="label">To win the match</span></div>
    </div>
  </section>

  <section class="panel">
    <h2>Overview</h2>
    <p>Tunny is played by <strong>4 players</strong> in fixed partnerships: <strong>North + South</strong> vs <strong>East + West</strong>. The first team to reach <strong>12 points</strong> wins the match. Teams earn points by bidding on their hand's strength, then trying to make (or beat) the contract.</p>
  </section>

  <section class="panel">
    <h2>The Cards</h2>
    <p>Each hand uses a 24-card deck: <strong>6 ranks × 4 suits</strong> (♠ ♥ ♦ ♣). Rank order, high to low:</p>
    <p><span class="card">J</span> <span class="card">9</span> <span class="card">A</span> <span class="card">10</span> <span class="card">K</span> <span class="card">Q</span></p>
    <p>Each card has a high-card-point (HCP) value:</p>
    <div class="table-scroll">
      <table>
        <tr><th>Card</th><td><span class="card">J</span></td><td><span class="card">9</span></td><td><span class="card">A</span></td><td><span class="card">10</span></td><td><span class="card">K</span></td><td><span class="card">Q</span></td></tr>
        <tr><th>HCP</th><td>30</td><td>18</td><td>12</td><td>10</td><td>3</td><td>2</td></tr>
      </table>
    </div>
    <p>Total HCP in each hand: <strong>300</strong>.</p>
  </section>

  <section class="panel">
    <h2>Game Flow</h2>
    <h3>1. Waiting Room</h3>
    <p>The first player to join becomes the <strong>admin</strong>; the next players fill the N/S/E/W seats, and anyone after that joins as a <strong>spectator</strong>. Three computer players (<strong>bots</strong>) are always available on the bench, so <strong>nobody is seated automatically</strong> — open seats stay empty until the admin seats someone. The admin seats a person or bot by clicking a position (<strong>N/S/E/W</strong>) next to their name in the <strong>People</strong> list of the admin panel, or uses the admin-only <strong>Assign Seats</strong> button, which seats waiting humans first and then bots at random open positions (the host sits too when no other human is waiting). The <strong>Determine Dealer</strong> button appears only when <strong>all 4 seats are filled</strong> — pressing it deals the cut cards.</p>

    <h3>2. Cut</h3>
    <p>Each player draws a card. The player with the highest cut card becomes the <strong>dealer</strong>, and the player to their left bids first. The dealer rotates clockwise to the next seat at the start of each new hand (the admin can also move the dealer manually).</p>

    <h3>3. Bidding</h3>
    <p>Starting with the player left of the dealer, each player either <strong>Passes</strong> or bids a multiple of <strong>10 between 50 and 200</strong>. Each bid must be higher than the current highest bid. The bidding board appears in the <strong>center of the table</strong>: use <strong>▲/▼</strong> to adjust your bid in steps of 10 (from the highest current bid + 10, up to a cap of 200), then press the value button to submit it.</p>
    <p>Bidding ends after <strong>3 consecutive passes</strong> following a bid. If everyone passes, the hand is re-dealt with the same dealer. The winning bidder becomes the <strong>declarer</strong>.</p>

    <h3>4. Trump Selection</h3>
    <p>The declarer selects one card from their hand. That card's suit becomes <strong>trump</strong>. The selected card is set aside from the declarer's hand and is visible only to the declarer until it is played or the trump is revealed. The remaining deck is then dealt out.</p>
    <p><strong>Redeal:</strong> If the declarer's team happens to hold <strong>all 6 cards of the trump suit</strong> after the deal, the hand is paused and the admin can press <strong>Redeal</strong> to deal fresh cards and start bidding again. Up to 3 same-dealer redeals are allowed before the dealer rotates.</p>

    <h3>5. Play</h3>
    <p>Players play tricks clockwise, following the lead suit whenever possible. If you cannot follow suit, you may play any card, including a trump. The highest card of the lead suit wins the trick unless a trump is played — then the highest trump wins. Each player plays their own hand; the declarer's partner is an independent player like anyone else.</p>
    <p><strong>Trump visibility:</strong> The trump suit is hidden from everyone (players and admin) until it is revealed. The admin sees the trump only when it is revealed or when the admin is acting as the declarer.</p>
    <ul>
      <li><strong>Ask Trump</strong> — any non-declarer player (the declarer's partner or a defender) may reveal the trump on their turn when they cannot follow the led suit. The reserved trump card then rejoins the declarer's hand as a normal card.</li>
      <li><strong>Play Trump</strong> — the declarer may play the reserved trump card to reveal the trump, but only when following a led suit while holding no card of that suit (never while leading), except on the <strong>final trick of a hand</strong>, where it is always available.</li>
    </ul>
    <p>Until the trump is revealed, trump-suit cards count as ordinary cards and cannot beat the led suit; once revealed, the highest trump in a trick wins.</p>

    <h3>Playing with Bots</h3>
    <p><strong>Three computer players (Bots)</strong> are always sitting on the bench — there is no "add bots" step. The admin seats a bot by clicking a position (<strong>N/S/E/W</strong>) next to its name in the <strong>People</strong> list of the admin panel. Bots fill real seats and play automatically — they never time out. A seated bot can be sent back to the bench with <strong>✕</strong> (its hand is saved for whoever takes the seat), and a human can take over a bot's seat at any time, even on a full table.</p>
    <p>The admin can also sit <strong>as a player</strong> on the table (<strong>Sit as Player</strong>) while keeping full admin powers, and step back off with <strong>Leave Seat</strong>.</p>

    <h3>6. Scoring</h3>
    <p>When all tricks are done, the admin reviews the hand and confirms it. The outcome is decided by <strong>HCP</strong>, not the trick count.</p>
    <ul>
      <li>If the declarer's team makes the contract, they earn <strong>2 points</strong> when the winning bid is <strong>≥ 100</strong>, otherwise <strong>1 point</strong>.</li>
      <li>If the declarer's team fails, the defending team earns <strong>double the bid's points</strong> (4 points for a bid ≥ 100, 2 otherwise).</li>
      <li>The winning team also earns <strong>2 bonus points</strong> for a <strong>slam</strong> — collecting all 300 HCP.</li>
    </ul>
    <p><strong>Bid vs. required HCP</strong> (the minimum HCP the declarer's team must collect):</p>
    <div class="table-scroll">
      <table>
        <tr><th>Bid</th><td>50</td><td>60</td><td>70</td><td>80</td><td>90</td><td>100</td><td>110</td><td>120</td><td>130</td><td>140</td><td>150</td><td>160</td><td>170</td><td>180</td><td>190</td><td>200</td></tr>
        <tr><th>HCP needed</th><td>150</td><td>160</td><td>170</td><td>180</td><td>190</td><td>200</td><td>210</td><td>220</td><td>230</td><td>240</td><td>250</td><td>260</td><td>270</td><td>280</td><td>290</td><td>300</td></tr>
      </table>
    </div>
    <p>Example: a <strong>100</strong> bid requires 200 HCP; a <strong>200</strong> bid requires all 300 HCP — otherwise the defending team wins.</p>
  </section>

  <section class="panel">
    <h2>Winning the Match</h2>
    <p>The first team to reach or cross <strong>12 points</strong> wins.</p>
  </section>

  <section class="panel">
    <h2>Timeouts &amp; Disconnects</h2>
    <ul>
      <li>Players have <strong>5 minutes</strong> for a turn (10 minutes when the admin must act). On timeout the admin can <strong>Take Over</strong> the seat — bidding, choosing trump, or playing that player's cards for them.</li>
      <li>If a player disconnects mid-game, their hand and state are saved. The admin can <strong>promote a spectator</strong> to fill the seat and restore their turn; until then, the admin can play that seat.</li>
      <li>If the admin disconnects, the first spectator (or player) is promoted to admin. If only the admin remains, the room closes and a fresh join starts a new table.</li>
    </ul>
  </section>

  <section class="panel">
    <h2>Admin Controls</h2>
    <p>The <strong>Host &amp; Table Controls</strong> panel below the table includes:</p>
    <ul>
      <li><strong>Seat overview</strong> — four cards showing who holds North, South, East and West, card counts, and vacated seats</li>
      <li><strong>People</strong> — one list with the <strong>Host</strong> first, then the three <strong>Bots</strong>, then any <strong>Observers</strong>. Each row has N/S/E/W buttons to seat that person/bot at an open seat, and ✕ to unseat a bot or move a player out of the seats</li>
      <li><strong>Game State</strong> — hand/trick, state, declarer, bid, trump</li>
      <li><strong>Tricks &amp; Scores</strong> — live trick-by-trick table with running HCP totals</li>
      <li><strong>Hand Log</strong> — debug trace of the latest hand</li>
      <li><strong>Scores</strong> — running scores, HCP and tricks this hand</li>
      <li><strong>Controls</strong> — Move Dealer, Reset Scores, Reset Game, Take Over, Confirm &amp; Next Hand</li>
    </ul>
    <p>During waiting/cut/redeal, the <strong>Determine Dealer</strong>, <strong>Start Game</strong>, and <strong>Redeal</strong> buttons appear in the message bar above your hand and can be used by any seated player or the host — <strong>Determine Dealer</strong> shows only once all 4 seats are filled and deals the cut cards, and the cut screen then offers <strong>Start Game</strong> to pick the dealer and begin bidding. While seats are open the bar also shows the admin-only <strong>Assign Seats</strong> button, which seats waiting humans and then existing bots at random open positions — with no humans waiting, the host sits too.</p>
  </section>

  <section class="panel feedback">
    <h2>Suggestions &amp; Recommendations</h2>
    <p>Have feedback, ideas, or suggestions to improve Tunny? We'd love to hear from you!</p>
    <a class="email" href="mailto:atul.note7@gmail.com">atul.note7@gmail.com</a>
  </section>

  <div class="back-bottom">
    <a class="back-btn" href="/">← Back to Game</a>
  </div>
</main>
<footer>
  <div class="footer-inner">
    <span>Real-time multiplayer · N+S vs E+W</span>
    <span class="version">Version ${version}</span>
  </div>
</footer>
</body></html>`;
}

module.exports = { renderInstructions };
