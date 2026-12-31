import React, { useState, useEffect, useCallback, useRef } from 'react';
import io from 'socket.io-client';
import './index.css';
import UIViewer from './UIViewer';

const SOCKET_URL = process.env.REACT_APP_SOCKET_URL;

const POSITION_NAMES = { N: 'North', S: 'South', E: 'East', W: 'West' };
const SUIT_ORDER = { '♠': 0, '♥': 1, '♦': 2, '♣': 3 };
const RANK_ORDER = { J: 0, '9': 1, A: 2, '10': 3, K: 4, Q: 5 };
const SUIT_NAMES = { '♠': 'Spades', '♥': 'Hearts', '♦': 'Diamonds', '♣': 'Clubs' };
const CARD_HCP = { J: 30, '9': 18, A: 12, '10': 10, K: 3, Q: 2 };

function handHCPRequirement(bid) {
  return bid + 100;
}

// Project the points a completed hand is about to award, using the same rules as
// confirmHand() on the server.
function previewHandAward(state) {
  if (!state || !state.declarer || !state.highestBid) return null;
  const declarerTeam = ['N', 'S'].includes(state.declarer.position) ? 'N-S' : 'E-W';
  const defendingTeam = declarerTeam === 'N-S' ? 'E-W' : 'N-S';
  const declarerHcp = state.teamPoints?.[declarerTeam] || 0;
  const made = declarerHcp >= handHCPRequirement(state.highestBid);
  const basePts = state.highestBid >= 100 ? 2 : 1;
  const winnerTeam = made ? declarerTeam : defendingTeam;
  let pts = made ? basePts : basePts * 2;
  if ((state.teamPoints?.[winnerTeam] || 0) >= 300) pts += 2;
  return { winnerTeam, pts };
}

function App() {
  if (window.location.pathname === '/ui') {
    return <UIViewer />;
  }

  const [socket, setSocket] = useState(null);
  const [socketConnected, setSocketConnected] = useState(true);
  const [gameState, setGameState] = useState(null);
  const [screen, setScreen] = useState('login');
  const [playerId, setPlayerId] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSpectator, setIsSpectator] = useState(false);
  const [name, setName] = useState(localStorage.getItem('tunny_name') || 'test');
  const [error, setError] = useState('');
  const [timedOut, setTimedOut] = useState(null);
  const [incBid, setIncBid] = useState(50);
  const actionLockRef = useRef(false);
  const joinedRef = useRef(false);
  const [showHandLog, setShowHandLog] = useState(false);
  const [ctrlMenuOpen, setCtrlMenuOpen] = useState(false);
  const [mobileAdminOpen, setMobileAdminOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('tunny_theme');
    return saved === 'classic' || saved === 'club' ? saved : 'classic';
  });
  const [version, setVersion] = useState('');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('tunny_theme', theme);
  }, [theme]);

  const sendOnce = useCallback((type, payload) => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    socket.emit(type, payload);
  }, [socket]);

  const unlockAction = useCallback(() => { actionLockRef.current = false; }, []);


  const showError = useCallback((msg) => { setError(msg); setTimeout(() => setError(''), 5000); }, []);

  useEffect(() => {
    const s = SOCKET_URL ? io(SOCKET_URL) : io();
    setSocket(s);
    // Fires on initial connect and every transport-level reconnect. Only re-emits the
    // saved token mid-session (after the user already joined this page) so the seat
    // re-binds instead of being dropped. A fresh page load still shows the login
    // screen so the name can be changed.
    s.on('connect', () => {
      setSocketConnected(true);
      const savedName = localStorage.getItem('tunny_name');
      const savedId = localStorage.getItem('tunny_id');
      if (joinedRef.current && savedId && savedName) {
        s.emit('create_room', { playerName: savedName, playerId: savedId });
      }
    });
    s.on('disconnect', () => setSocketConnected(false));
    s.on('connect_error', () => setSocketConnected(false));
    s.on('room_list', () => {});
    s.on('error', (e) => { showError(e.message); unlockAction(); });
    s.on('demoted_to_spectator', (d) => {
      setIsSpectator(true);
      setIsAdmin(false);
      setScreen('game');
      if (d && d.message) showError(d.message); else showError('You are now a spectator');
    });
    return () => s.disconnect();
  }, [showError]);

  useEffect(() => {
    if (!socket) return;
    socket.on('room_joined', (data) => {
      joinedRef.current = true;
      if (data.playerId) localStorage.setItem('tunny_id', data.playerId);
      setPlayerId(data.playerId);
      setIsAdmin(data.isAdmin);
      setIsSpectator(!!data.isSpectator);
      setScreen(data.isAdmin ? 'game' : 'room');
    });
    socket.on('state', (state) => {
      unlockAction();
      setGameState(state);
      if (state.timedOutHand == null) setTimedOut(null);
      if (state.me) {
        setIsAdmin(state.me.isAdmin);
        setIsSpectator(!!state.me.isSpectator);
        setPlayerId(state.me.id);
      }
      setScreen(state.state === 'hand_review' ? 'review' : 'game');
    });
    socket.on('cut_start', () => { setScreen('game'); });
    socket.on('game_over', () => setScreen('game'));
    socket.on('next_hand', () => setScreen('game'));
    socket.on('game_reset', () => { joinedRef.current = false; setScreen('login'); setGameState(null); });
    socket.on('player_timed_out', (d) => setTimedOut(d));
    socket.on('hand_end', () => setScreen('review'));
    socket.on('trump_selection', () => setScreen('game'));
    socket.on('game_playing', () => setScreen('game'));
    socket.on('trump_revealed', () => { /* state update handles it */ });
    socket.on('redeal_pending', () => { setScreen('game'); setTimedOut(null); unlockAction(); });
    socket.on('redealed', (d) => { unlockAction(); showError(`Redeal done${d && d.dealer ? ' — new dealer ' + d.dealer : ''}`); });
    socket.on('seats_assigned', () => {});
    socket.on('player_joined', () => {});
    socket.on('room_closed', (data) => {
      joinedRef.current = false;
      setGameState(null);
      setScreen('login');
      showError(data.message);
    });
    socket.on('player_left', (data) => {
      if (data.reconnecting) showError(`${data.playerName} is reconnecting…`);
      else showError(`${data.playerName} dropped out`);
    });
    socket.on('player_demoted', (data) => {
      if (data.playerId === playerId) return;
      showError(`${data.playerName} was moved to spectator`);
    });
    socket.on('spectator_joined', () => {});
    socket.on('spectator_left', () => {});
    socket.on('spectator_promoted', (data) => {
      showError(`${data.playerName} promoted to player`);
    });
    socket.on('dealer_rotated', () => {});
    socket.on('admin_changed', () => { /* state update promotes the new admin */ });
  }, [socket]);

  useEffect(() => {
    if (gameState?.state === 'bidding') {
      const hb = gameState.highestBid || 0;
      setIncBid(hb === 0 ? 50 : Math.min(hb + 10, 200));
    }
  }, [gameState?.state, gameState?.highestBid]);

  useEffect(() => {
    fetch('/settings.json')
      .then(r => r.json())
      .then(s => { if (s && s.version) setVersion(s.version); })
      .catch(() => {});
  }, []);

  const placeMyBid = () => {
    sendOnce('bid', { bid: incBid });
  };

  const joinGame = () => {
    if (!name) return showError('Enter your name');
    localStorage.setItem('tunny_name', name);
    socket.emit('create_room', { playerName: name, playerId: localStorage.getItem('tunny_id') || undefined });
  };

  const renderTopBar = (variant) => {
    const isGame = variant === 'game' && !!gameState;
    return (
      <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group">
            <div className="brand">
              <span className="brand-suit" aria-hidden="true">♠</span>
              <span className="brand-name">Tunny Club</span>
              {!isGame && <span className="brand-suit red" aria-hidden="true">♥</span>}
            </div>
            {isGame && <span className="topbar-hand">· Hand {gameState.handNumber}</span>}
          </div>
          {isGame ? (
            <div className="topbar-chips">
              {gameState.highestBid ? (
                <div className="chip chip-muted">
                  <span>Bid</span>
                  <span className="chip-value">{gameState.highestBid}</span>
                </div>
              ) : null}
            </div>
          ) : (
            <nav className="topbar-nav" aria-label="Lobby links">
              <a className="btn btn-secondary btn-sm" href="/instructions" target="_blank" rel="noreferrer">
                <span className="material-symbols-outlined">menu_book</span>
                <span>How to play</span>
              </a>
            </nav>
          )}
          {isGame && (
            <div className="topbar-actions">
              <a className="icon-btn" href="/instructions" target="_blank" rel="noreferrer" aria-label="How to play" title="How to play">
                <span className="material-symbols-outlined">help</span>
              </a>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowSettings(true)}
                aria-label="Settings"
                title="Settings"
              >
                <span className="material-symbols-outlined">settings</span>
              </button>
            </div>
          )}
        </div>
      </header>
      {showSettings && (
        <div className="settings-backdrop" onClick={() => setShowSettings(false)}>
          <div
            className="settings-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Settings"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="settings-head">
              <h3>Settings</h3>
              <button
                type="button"
                className="admin-sheet-close"
                onClick={() => setShowSettings(false)}
                aria-label="Close settings"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <div className="settings-section">
              <div className="settings-label">Theme</div>
              <div className="theme-options">
                <button
                  type="button"
                  className={`theme-option${theme === 'classic' ? ' selected' : ''}`}
                  onClick={() => setTheme('classic')}
                >
                  <span className="theme-swatches">
                    <span className="theme-swatch" style={{ background: '#1a5c1a' }} />
                    <span className="theme-swatch" style={{ background: '#f0c040' }} />
                    <span className="theme-swatch" style={{ background: '#2d6e2d' }} />
                  </span>
                  <span className="theme-option-title">Classic</span>
                  <span className="theme-option-desc">Green &amp; gold</span>
                </button>
                <button
                  type="button"
                  className={`theme-option${theme === 'club' ? ' selected' : ''}`}
                  onClick={() => setTheme('club')}
                >
                  <span className="theme-swatches">
                    <span className="theme-swatch" style={{ background: '#202020' }} />
                    <span className="theme-swatch" style={{ background: '#60CDFF' }} />
                    <span className="theme-swatch" style={{ background: '#C3A6EA' }} />
                  </span>
                  <span className="theme-option-title">Tunny Club</span>
                  <span className="theme-option-desc">Dark blue</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
    );
  };

  const renderSiteFooter = (includeVersion) => (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <p>Real-time multiplayer · N+S vs E+W</p>
        <div className="footer-right">
          <span className="credit-inline">
            Courtesy of <a href="https://render.com/" target="_blank" rel="noreferrer">render.com</a>
          </span>
          {includeVersion && version && <span className="version">v{version}</span>}
        </div>
      </div>
    </footer>
  );

  // --- Login ---
  if (screen === 'login') {
    return (
      <div className="design-shell login-shell">
        {renderTopBar('lobby')}
        {!socketConnected && <div className="reconnect-banner">Connection lost — reconnecting…</div>}
        {error && <div className="toast error">{error}</div>}
        <main className="lobby-main">
          <div className="lobby-grid">
            <section className="glass-panel join-panel">
              <div className="stack-lg">
                <div className="stack-xs">
                  <h1 className="display-title">Take a seat at the table</h1>
                  <p className="lede">
                    24-card partnership Tunny. First to join hosts the room; the next four deal in as N+S vs E+W.
                  </p>
                </div>
                <form className="form-stack" onSubmit={(e) => { e.preventDefault(); joinGame(); }}>
                  <label className="field">
                    <span className="field-label">Your name</span>
                    <input
                      type="text"
                      placeholder="Enter your display name"
                      value={name}
                      onChange={e => setName(e.target.value)}
                      aria-describedby="join-name-hint"
                    />
                    <span id="join-name-hint" className="field-hint">Visible to players and observers at the table</span>
                  </label>
                  <div className="button-row">
                    <button type="submit" className="btn btn-primary">
                      <span>Join table</span>
                    </button>
                    <a className="btn btn-secondary" href="/demo/tunny-demo.mp4" target="_blank" rel="noreferrer">
                      <span className="material-symbols-outlined">play_circle</span>
                      <span>Watch demo</span>
                    </a>
                  </div>
                </form>
                <div className="join-theme-row">
                  <span className="join-theme-label">Theme</span>
                  <div className="join-theme-options" role="group" aria-label="Theme">
                    <button
                      type="button"
                      className={`theme-pill${theme === 'classic' ? ' selected' : ''}`}
                      aria-pressed={theme === 'classic'}
                      onClick={() => setTheme('classic')}
                    >
                      <span className="theme-swatches">
                        <span className="theme-swatch" style={{ background: '#1a5c1a' }} />
                        <span className="theme-swatch" style={{ background: '#f0c040' }} />
                      </span>
                      <span>Classic</span>
                    </button>
                    <button
                      type="button"
                      className={`theme-pill${theme === 'club' ? ' selected' : ''}`}
                      aria-pressed={theme === 'club'}
                      onClick={() => setTheme('club')}
                    >
                      <span className="theme-swatches">
                        <span className="theme-swatch" style={{ background: '#202020' }} />
                        <span className="theme-swatch" style={{ background: '#60CDFF' }} />
                      </span>
                      <span>Tunny Club</span>
                    </button>
                  </div>
                </div>
              </div>
              <div className="rules-strip">
                <div className="rule-tile">
                  <span className="rule-value">24</span>
                  <span className="rule-label">Cards (J–Q)</span>
                </div>
                <div className="rule-tile">
                  <span className="rule-value">300</span>
                  <span className="rule-label">Total HCP</span>
                </div>
                <div className="rule-tile">
                  <span className="rule-value secondary">50–200</span>
                  <span className="rule-label">Bid range</span>
                </div>
              </div>
            </section>

            <section className="glass-panel lobby-panel">
              <div className="stack-md">
                <div className="panel-head">
                  <h2 className="panel-title">How the table works</h2>
                  <span className="badge-status">N+S vs E+W</span>
                </div>
                <div className="info-list">
                  <div className="info-row">
                    <span className="info-dot" />
                    <div>
                      <div className="info-row-title">One shared table</div>
                      <div className="info-row-desc">
                        The first to join hosts; the next four sit North, South, East and West. Bots fill open seats.
                      </div>
                    </div>
                  </div>
                  <div className="info-row">
                    <span className="info-dot secondary" />
                    <div>
                      <div className="info-row-title">Bid 50–200, then set trump</div>
                      <div className="info-row-desc">
                        Highest bidder names trump and leads the contract.
                      </div>
                    </div>
                  </div>
                  <div className="info-row">
                    <span className="info-dot" />
                    <div>
                      <div className="info-row-title">Six tricks, High-Card Points (HCP) decide</div>
                      <div className="info-row-desc">
                        Win tricks to collect points: J 30, 9 18, A 12, 10 10, K 3, Q 2. Reach bid + 100. First team to 12 wins.
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <a className="btn btn-secondary btn-block" href="/instructions" target="_blank" rel="noreferrer">
                <span className="material-symbols-outlined">menu_book</span>
                <span>Read the full rules</span>
              </a>
            </section>
          </div>
        </main>
        {renderSiteFooter(true)}
      </div>
    );
  }

  if (!gameState) {
    return (
      <div className="design-shell">
        {renderTopBar('lobby')}
        <div className="loading">Connecting...</div>
      </div>
    );
  }

  const { me } = gameState;
  const myPos = me?.position;
  const players = gameState.players || [];
  const adminName = gameState.admin?.name || 'Admin';

  // --- Room view removed: single global table, non-admin waiting players see the game table ---

  // --- Hand Review ---
  if (gameState.state === 'hand_review' && screen === 'review') {
    const posOrder = ['N', 'S', 'E', 'W'];
    const rows = buildTrickRows(gameState.trickHistory || []);
    // Show the match score including the points this hand is about to award.
    // Mirrors confirmHand() scoring so the review totals match once confirmed.
    const handAward = previewHandAward(gameState);
    const nsReviewScore = (gameState.scores?.['N-S'] || 0) + (handAward?.winnerTeam === 'N-S' ? handAward.pts : 0);
    const ewReviewScore = (gameState.scores?.['E-W'] || 0) + (handAward?.winnerTeam === 'E-W' ? handAward.pts : 0);
    return (
      <div className="design-shell review-screen">
        {renderTopBar('game')}
        <main className="screen-main">
          <div className="review-head">
            <h2 className="review-title">Hand {gameState.handNumber} Review</h2>
            {gameState.highestBid ? <span className="badge-status">Highest Bid {gameState.highestBid} · {handHCPRequirement(gameState.highestBid)} HCP</span> : null}
          </div>
          <div className="review-scoreboard" aria-label="Match score">
            <div className={`review-score-card team-ns${nsReviewScore >= ewReviewScore ? ' leading' : ''}`}>
              <span className="review-score-team">N+S</span>
              <span className="score-val">{nsReviewScore}</span>
              <span className="score-unit">pts</span>
            </div>
            <div className={`review-score-card team-ew${ewReviewScore > nsReviewScore ? ' leading' : ''}`}>
              <span className="review-score-team">E+W</span>
              <span className="score-val">{ewReviewScore}</span>
              <span className="score-unit">pts</span>
            </div>
            {isAdmin && !isSpectator && (
              <button
                type="button"
                className="mobile-admin-toggle review-host-btn"
                onClick={() => setMobileAdminOpen(true)}
              >
                <span className="material-symbols-outlined">tune</span>
                <span>Host controls</span>
              </button>
            )}
          </div>
          {(error || !isAdmin) && (
            <div className="message-bar">
              {error && <span>{error}</span>}
              {!isAdmin && <span>Waiting for admin to confirm...</span>}
            </div>
          )}
          <section className="glass-panel review-panel">
            <div className="ac-trick-table review-table">
              <div className="ac-trick-table-header">
                <span className="ac-tt-trick">Trick</span>
                <span className="ac-tt-pts">Team Totals</span>
                {posOrder.map(pos => {
                  const p = players.find(x => x.position === pos);
                  return (
                    <span key={pos} className="ac-tt-card">{p?.name || POSITION_NAMES[pos]}{gameState.declarer?.position === pos && gameState.trumpSuit ? <span className={`trump-suit ${gameState.trumpSuit === '♥' || gameState.trumpSuit === '♦' ? 'red' : ''}`}>{gameState.trumpSuit}</span> : null}</span>
                  );
                })}
              </div>
              {rows.map((r, i) => (
                <div key={i} className={`ac-trick-table-row${r.winner ? ` win-${r.winner === 'N-S' ? 'ns' : 'ew'}` : ''}`}>
                  <span className="ac-tt-trick">{i + 1}</span>
                  <span className="ac-tt-pts team-totals">
                    <span className="team-total">{r.winner === 'N-S' ? `+${r.ns}` : `+${r.ew}`}</span>
                  </span>
                  {posOrder.map(pos => {
                    const isWinner = r.winnerPosition === pos;
                    const isLeader = r.leaderPosition === pos;
                    return (
                      <span key={pos} className="ac-tt-card">
                        {miniCard(r.cards[pos], isWinner, isLeader)}
                        {!r.cards[pos] && <span className="ac-empty" style={{ padding: 0 }}>—</span>}
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
          </section>
          {isAdmin && (
            <div className="review-actions">
              <button className="btn btn-primary btn-lg" onClick={() => sendOnce('confirm_hand')}>
                Confirm &amp; Next Hand
              </button>
            </div>
          )}
        </main>
        {renderAdminSheet()}
        {renderSiteFooter(true)}
      </div>
    );
  }

  // --- Game over ---
  if (gameState.state === 'game_over') {
    const winnerTeam = gameState.winner;
    const winNames = players.filter(p => p.team === winnerTeam).map(p => p.name).join(' & ');
    return (
      <div className="design-shell gameover-screen">
        {renderTopBar('game')}
        <main className="screen-main gameover-main">
          <h2 className="gameover-title">Game Over</h2>
          <div className="winner-banner">{winNames} Win</div>
          <div className="final-scores">
            <div className="score-card">
              <h3>N-S</h3>
              <div className="score-num">{gameState.scores?.['N-S'] || 0}</div>
              {players.filter(p => p.team === 'N-S').map(p => <div key={p.id}>{p.name}{gameState.declarer?.id === p.id && gameState.trumpSuit ? <span className={`trump-suit ${gameState.trumpSuit === '♥' || gameState.trumpSuit === '♦' ? 'red' : ''}`}>{gameState.trumpSuit}</span> : null}</div>)}
            </div>
            <div className="score-card">
              <h3>E-W</h3>
              <div className="score-num">{gameState.scores?.['E-W'] || 0}</div>
              {players.filter(p => p.team === 'E-W').map(p => <div key={p.id}>{p.name}{gameState.declarer?.id === p.id && gameState.trumpSuit ? <span className={`trump-suit ${gameState.trumpSuit === '♥' || gameState.trumpSuit === '♦' ? 'red' : ''}`}>{gameState.trumpSuit}</span> : null}</div>)}
            </div>
          </div>
          <form className="login-box gameover-join" onSubmit={(e) => { e.preventDefault(); joinGame(); }}>
            <input placeholder="Your Name" value={name} onChange={e => setName(e.target.value)} />
            <button type="submit">Join</button>
          </form>
        </main>
        {renderSiteFooter(true)}
      </div>
    );
  }


  // ─── GAME TABLE (bidding / trump / playing) ───
  const isBidding = gameState.state === 'bidding';
  const isTrump = gameState.state === 'trump_selection';
  const isPlaying = gameState.state === 'playing';
  const highestBid = gameState.highestBid;

  const curPlayer = gameState.currentPlayer;
  const isMyTurn = curPlayer?.id === playerId;
  const isDeclarer = gameState.declarer?.id === playerId;
  const vacatedTurnPos = curPlayer && curPlayer.id === null ? curPlayer.position : null;
  const vacatedPlayer = vacatedTurnPos ? vacatedAt(vacatedTurnPos) : null;
  const declarerVacated = gameState.declarer ? vacatedAt(gameState.declarer.position) : null;
  const timedOutHand = gameState.timedOutHand;
  const timedOutTurn = isAdmin && timedOutHand && curPlayer && curPlayer.id === timedOutHand.playerId;
  const timedOutDeclarer = isAdmin && timedOutHand && gameState.declarer && gameState.declarer.id === timedOutHand.playerId;
const seatedCount = Object.keys(gameState.positions || {}).length;
  const humanSeated = (gameState.players || []).filter(p => !p.isBot).length;
  const tableFull = seatedCount === 4;
  // Anyone SITTING at a seat (plus the host admin) can advance waiting/cut/redeal.
  const canStartFlow = !!me && !me.isBot && (me.position || me.isAdmin);
  // Assign Seats is admin-only: it seats unseated humans first, then the always-available
  // bots; the admin fills a seat only when no humans are in the gallery.
  const unseatedHumans = (gameState.players || []).filter(p => !p.isBot && !p.position).length;
  const unseatedBots = (gameState.spectators || []).filter(s => s.isBot && !s.position).length;
  const adminUnseated = !!me && me.isAdmin && !me.position;
  const assignSeatsEnabled = !!me && me.isAdmin && seatedCount < 4 &&
    (unseatedHumans > 0 || unseatedBots > 0 || adminUnseated);

  // The current "who is acting" line, folded into the unified message bar.
  const currentActionText = [
    isBidding && `${curPlayer?.name || 'Someone'} is bidding${isAdmin && vacatedTurnPos ? ' — you bid this seat' : ''}${highestBid ? ` · High bid ${highestBid}` : ''}`,
    isTrump && (isDeclarer
      ? 'Select trump — tap a card from your hand'
      : `${players.find(p => p.position === gameState.declarer?.position)?.name || 'Declarer'} is selecting trump${isAdmin && declarerVacated ? ' — you choose for this seat' : ''}`),
    gameState.state === 'redeal_pending' && null,
    isPlaying && `${curPlayer?.name || 'Someone'}'s turn${isAdmin && vacatedTurnPos ? ' — you play this seat' : ''}`,
    gameState.state === 'hand_review' && 'Hand review — waiting for admin to confirm',
    gameState.state === 'game_over' && `${gameState.winner} wins!`
  ].filter(Boolean).join(' · ');

  // Trump action rules: hidden by default — only on your turn when you can't follow the led suit
  const ledSuit = gameState.currentTrick?.[0]?.card?.suit || null;
  const iHoldLeadSuit = !!ledSuit && (me?.hand || []).some(c => c.suit === ledSuit);
  const canTrumpAction = isMyTurn && !!ledSuit && !iHoldLeadSuit;
  const isLastTrick = gameState.trickNumber === 5;
  const showAskTrump = isPlaying && !isDeclarer && myPos && !gameState.trumpRevealed && canTrumpAction;
  const showPlayTrump = isPlaying && isDeclarer && myPos && !gameState.trumpRevealed && gameState.trumpCard && isMyTurn &&
    (isLastTrick || canTrumpAction || (me?.hand || []).length === 0);
  const showTakeOver = !!(timedOut && isAdmin && timedOut.playerId);
  const showFlowAction = gameState.state === 'waiting' || gameState.state === 'cut' || !!gameState.redealPending;
  const hasSlotActions = showAskTrump || showPlayTrump || showTakeOver;

  // Who set the trump + contract progress ("Need X · made Y" HCP)
  const declarerName = gameState.declarer
    ? (playerAtPos(gameState.declarer.position)?.name || POSITION_NAMES[gameState.declarer.position])
    : null;
  const dealerName = gameState.dealer
    ? (playerAtPos(gameState.dealer.position)?.name || gameState.dealer.name || POSITION_NAMES[gameState.dealer.position])
    : null;
  const declarerTeamPos = gameState.declarer ? (['N', 'S'].includes(gameState.declarer.position) ? 'N-S' : 'E-W') : null;
  const contractNeed = (isPlaying || isTrump) && gameState.highestBid ? handHCPRequirement(gameState.highestBid) : null;

  // A completed trick stays on display until the first card of the next trick is played:
  // while currentTrick is empty during play, fall back to the last trickHistory entry.
  const lastTrickEntry = (!gameState.currentTrick?.length && gameState.trickHistory?.length && !showAskTrump && !showPlayTrump)
    ? gameState.trickHistory[gameState.trickHistory.length - 1] : null;
  const shownTrick = gameState.currentTrick?.length > 0
    ? gameState.currentTrick
    : (lastTrickEntry
      ? lastTrickEntry.cards.map(c => ({ playerId: c.playerId, playerName: c.playerName, position: c.position, card: { suit: c.card.suit, rank: c.card.rank } }))
      : []);
  const potHcp = shownTrick.reduce((sum, e) => sum + (CARD_HCP[e.card?.rank] || 0), 0);
  const nsScore = gameState.scores?.['N-S'] || 0;
  const ewScore = gameState.scores?.['E-W'] || 0;
  const nsHcp = gameState.teamPoints?.['N-S'] || 0;
  const ewHcp = gameState.teamPoints?.['E-W'] || 0;
  const tableStatusLabel = isPlaying
    ? `Trick ${gameState.trickNumber + 1} of 6`
    : isBidding
      ? (highestBid ? `Bidding · High bid ${highestBid}` : 'Bidding')
      : isTrump
        ? 'Trump selection'
        : gameState.state === 'waiting'
          ? `Waiting · ${seatedCount}/4 seated`
          : gameState.state === 'cut'
            ? 'Cut for dealer'
            : gameState.state === 'redeal_pending'
              ? 'Redeal pending'
              : gameState.state;

  // Build table positions relative to viewer (admin has no position — fixed N/E/S/W)
  const ORDER = ['N', 'E', 'S', 'W'];
  let posOrder = ORDER.slice();
  if (myPos) {
    const myIdx = ORDER.indexOf(myPos);
    const opp = ORDER[(myIdx + 2) % 4];
    posOrder = [opp, ORDER[(myIdx + 3) % 4], myPos, ORDER[(myIdx + 1) % 4]];
  }

  // Which vacated seat (if any) the dock shows to the admin for manual play:
  // the seat on turn takes priority so a vacated seat anywhere can be played,
  // otherwise keep showing a vacated South seat as before.
  const vacatedDockPos = isAdmin
    ? ((isPlaying && vacatedTurnPos && vacatedAt(vacatedTurnPos))
        ? vacatedTurnPos
        : (vacatedAt(posOrder[2]) ? posOrder[2] : null))
    : null;

  function playerAtPos(pos) { return players.find(p => p.position === pos); }

  function seatRole(pos) {
    const dPos = gameState.declarer?.position;
    if (dPos) {
      if (dPos === pos) return 'Declarer';
      const dTeam = ['N', 'S'].includes(dPos) ? 'N-S' : 'E-W';
      const pTeam = ['N', 'S'].includes(pos) ? 'N-S' : 'E-W';
      return dTeam === pTeam ? 'Partner' : 'Defender';
    }
    return ['N', 'S'].includes(pos) ? 'N+S' : 'E+W';
  }

  function seatCardCount(p, pos, v) {
    if (p) {
      if (p.cardCount != null) return p.cardCount;
      let n = (p.hand || []).length;
      if (gameState.trumpCard && gameState.declarer?.id === p.id) n += 1;
      return n;
    }
    if (v) {
      let n = (v.hand || []).length;
      if (gameState.trumpCard && gameState.declarer?.position === pos) n += 1;
      return n;
    }
    return 0;
  }

  function renderSeatPlate(pos, area) {
    const p = playerAtPos(pos);
    const v = vacatedAt(pos);
    const assigned = !!(gameState.positions?.[pos] || p || v);
    const name = p?.name || v?.playerName || (assigned ? POSITION_NAMES[pos] : 'Open seat');
    const team = p?.team || v?.team || (['N', 'S'].includes(pos) ? 'N-S' : 'E-W');
    const isMe = me?.position === pos || (p && p.id === playerId);
    const isVacated = !!v && !p;
    const isBot = !!p?.isBot;
    const offline = !!p && p.online === false;
    const cards = seatCardCount(p, pos, v);
    const showCards = cards > 0 && ['cut', 'bidding', 'trump_selection', 'playing', 'redeal_pending'].includes(gameState.state);
    const activeTurn = curPlayer && curPlayer.position === pos && (isPlaying || isBidding || isTrump);
    const dotClass = offline || isVacated ? 'offline' : (isBot ? 'secondary' : '');
    const role = seatRole(pos);
    const showHcp = area === 'south' && (isPlaying || isBidding || isTrump);
    return (
      <div className={`seat-plate seat-plate-${area}${isMe ? ' me' : ''}${activeTurn ? ' active-turn' : ''}${isVacated ? ' vacated' : ''}`}>
        <span className={`status-dot ${dotClass}`} aria-hidden="true" />
        <div className="seat-names">
          <span className="seat-name">{name}</span>
          <span className="seat-meta">{POSITION_NAMES[pos]} · {role}</span>
        </div>
        {isMe && isMyTurn && isPlaying && <span className="badge-turn">Your turn</span>}
        {showCards && <span className="badge-count">{cards} {cards === 1 ? 'card' : 'cards'}</span>}
        {showHcp && <span className="seat-hcp">{gameState.teamPoints?.[team] || 0} HCP won</span>}
      </div>
    );
  }

  function renderCard(c, small) {
    if (!c) return null;
    const isRed = c.suit === '♥' || c.suit === '♦';
    // Face: value top-left + bottom-right, one big suit glyph in the middle.
    return (
      <span className={`pc${small ? ' sm' : ''}${isRed ? ' red' : ''}`}>
        <span className="ix tl">{c.rank}</span>
        <span className="ix br">{c.rank}</span>
        <span className="cpip">{c.suit}</span>
      </span>
    );
  }

  function sortHand(hand) {
    return (hand || []).slice().sort((a, b) =>
      (SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit]) || (RANK_ORDER[a.rank] - RANK_ORDER[b.rank]));
  }



  function miniCard(c, isWinner, isLeader) {
    if (!c) return null;
    const isRed = c.suit === '♥' || c.suit === '♦';
    return (
      <span className={`mini-card${isWinner ? ' trick-winner' : ''} ${isRed ? 'red' : ''}`}>
        {c.rank}<span className="suit-mark">{c.suit}</span>
        {isLeader && <span className="trick-leader review-leader" title="Started the trick" aria-label="Started the trick">1</span>}
      </span>
    );
  }

  function buildTrickRows(trickHistory) {
    let nsRunning = 0;
    let ewRunning = 0;
    return (trickHistory || []).map(t => {
      const cardAt = {};
      for (const c of t.cards) cardAt[c.position] = c.card;
      const leaderPosition = t.cards && t.cards.length > 0 ? t.cards[0].position : null;
      const winValue = t.winnerPoints != null
        ? t.winnerPoints
        : (t.teamPoints?.['N-S'] || 0) + (t.teamPoints?.['E-W'] || 0);
      if (t.winnerTeam === 'N-S') nsRunning += winValue;
      else ewRunning += winValue;
      return {
        t,
        cards: cardAt,
        winner: t.winnerTeam,
        winnerPosition: t.winnerPosition,
        leaderPosition,
        ns: nsRunning,
        ew: ewRunning
      };
    });
  }

  function vacatedAt(pos) {
    return (gameState.vacatedHands || []).find(v => v.position === pos) || null;
  }

  function renderVacated(pos, vertical) {
    const v = vacatedAt(pos);
    if (!v) return null;
    const isTurn = curPlayer && curPlayer.id === null && curPlayer.position === pos;
    const clickable = isAdmin && isPlaying && isTurn;
    const vacatedHoldsLead = !!ledSuit && (v.hand || []).some(c => c.suit === ledSuit);
    const isVacatedDeclarer = isPlaying && gameState.declarer && gameState.declarer.position === pos;
    // Mirrors _playTrumpCore: allowed on the last trick, when the seat holds no
    // led-suit card while following, or when its hand is empty (reserved trump is
    // then the only card left). The last clause must stay in step with the engine
    // so an admin taking over an empty declarer can never be shown a dead table.
    const vacatedOnlyCardLeft = (v.hand || []).length === 0;
    const vacatedTrumpAllowed = isAdmin && isPlaying && isTurn && isVacatedDeclarer && gameState.trumpCard && !gameState.trumpRevealed && (isLastTrick || vacatedOnlyCardLeft || (!!ledSuit && !vacatedHoldsLead));
    return (
      <div className={`vacated-hand${vertical ? ' vert' : ''}`}>
        {isAdmin && (
          <div className="vacated-tag">
            <span>{isTurn ? `Play for ${v.playerName}` : `Vacant seat · ${v.playerName}`}</span>
            <button type="button" className="vacated-seat-bot"
              onClick={() => sendOnce('seat_bot', { position: pos })}>
              Seat bot
            </button>
          </div>
        )}
        {v.hand.map((c, i) => (
          <button key={i} className="vacated-card-btn" disabled={!clickable}
            onClick={() => clickable && (setTimedOut(null), sendOnce('admin_play', { position: pos, card: { suit: c.suit, rank: c.rank } }))}>
            {renderCard(c)}
          </button>
        ))}
        {vacatedTrumpAllowed && (
          <button className="action-btn" onClick={() => (setTimedOut(null), sendOnce('admin_play', { position: pos, trump: true }))}>
            Play Trump (take over)
          </button>
        )}
      </div>
    );
  }

  function renderTimedOut() {
    if (!timedOutHand) return null;
    const isTurn = curPlayer && curPlayer.id === timedOutHand.playerId;
    const clickable = isAdmin && isPlaying && isTurn;
    const timedOutHoldsLead = !!ledSuit && (timedOutHand.hand || []).some(c => c.suit === ledSuit);
    const isTimedOutDeclarer = isPlaying && gameState.declarer && gameState.declarer.id === timedOutHand.playerId;
    // Same engine rule as renderVacated above - see _playTrumpCore `onlyCardLeft`.
    const timedOutOnlyCardLeft = (timedOutHand.hand || []).length === 0;
    const timedOutTrumpAllowed = isAdmin && isPlaying && isTurn && isTimedOutDeclarer && gameState.trumpCard && !gameState.trumpRevealed && (isLastTrick || timedOutOnlyCardLeft || (!!ledSuit && !timedOutHoldsLead));
    return (
      <div className="vacated-hand">
        {isAdmin && isTurn && <div className="vacated-tag">Play for {timedOutHand.playerName}</div>}
        {timedOutHand.hand.map((c, i) => (
          <button key={i} className="vacated-card-btn" disabled={!clickable}
            onClick={() => clickable && (setTimedOut(null), sendOnce('admin_play', { targetId: timedOutHand.playerId, card: { suit: c.suit, rank: c.rank } }))}>
            {renderCard(c)}
          </button>
        ))}
        {timedOutTrumpAllowed && (
          <button className="action-btn" onClick={() => (setTimedOut(null), sendOnce('admin_play', { targetId: timedOutHand.playerId, trump: true }))}>
            Play Trump (take over)
          </button>
        )}
      </div>
    );
  }



  function renderAdminSheet() {
    if (!isAdmin || isSpectator) return null;
    const log = gameState.lastHandLog;
    const tableFull = Object.keys(gameState.positions || {}).length === 4;
    const handAward = gameState.state === 'hand_review' ? previewHandAward(gameState) : null;
    const humanSpectators = (gameState.spectators || []).filter(s => !s.isBot);
    const botSpectators = (gameState.spectators || []).filter(s => s.isBot);
    const trickOrder = ['N', 'S', 'E', 'W'];
    const hostSeated = !!myPos;
    // Only offer genuinely unoccupied seats in the People list.
    const seatOpenFor = (pos) => !gameState.positions?.[pos];
    // A seated human can only be moved between seats before the hand starts — moving
    // them mid-hand would leave their old seat empty.
    const canReseatHuman = gameState.state === 'waiting' || gameState.state === 'cut';
    // Deduplicate by id and ignore stale seat references: only the player actually
    // listed for a position in gameState.positions is treated as seated there.
    const botMap = new Map();
    for (const b of [...players.filter(p => p.isBot), ...botSpectators]) {
      if (!b || !b.id) continue;
      const validPos = b.position && gameState.positions?.[b.position] === b.id ? b.position : null;
      const candidate = { ...b, position: validPos, team: validPos ? b.team : null };
      const prev = botMap.get(b.id);
      if (!prev || (!prev.position && candidate.position)) botMap.set(b.id, candidate);
    }
    const allBots = [...botMap.values()];
    const openSeats = ['N', 'S', 'E', 'W'].filter(seatOpenFor);
    const hasBenchBot = allBots.some(b => !b.position);
    // Humans (other than the host) stay listed under Observers whether they hold a seat
    // or not — seating an observer must not make them vanish from the People list.
    // Vacated seat placeholders are not people and are excluded.
    const observerMap = new Map();
    for (const p of players.filter(p => !p.isBot && !p.isAdmin && !p.vacated)) {
      observerMap.set(p.id || `pos:${p.position}`, p);
    }
    for (const s of humanSpectators) {
      if (!observerMap.has(s.id)) observerMap.set(s.id, s);
    }
    const observers = [...observerMap.values()];
    const controlsMenu = (
      <>
        <button className="ac-menu-btn" onClick={() => setCtrlMenuOpen(o => !o)}>
          Controls <span aria-hidden="true">{ctrlMenuOpen ? '▴' : '▾'}</span>
        </button>
        {ctrlMenuOpen && (
          <div className="ac-menu">
            <button className="ac-btn blue" onClick={() => { setCtrlMenuOpen(false); sendOnce('rotate_dealer'); }}>Move Dealer</button>
            <button className="ac-btn orange" onClick={() => { setCtrlMenuOpen(false); sendOnce('reset_scores'); }}>Reset Scores</button>
            <button className="ac-btn orange" onClick={() => { setCtrlMenuOpen(false); sendOnce('reset_game'); }}>Reset Game</button>
            {!timedOut && (
              <button className="ac-btn green" onClick={() => { setCtrlMenuOpen(false); sendOnce('confirm_hand'); }}>Confirm &amp; Next Hand</button>
            )}
            <div className="ac-menu-sep" />
            <button className="ac-btn gray" onClick={() => setShowHandLog(s => !s)}>
              {showHandLog ? 'Hide Hand Log' : 'Hand Log (debug)'}
            </button>
          </div>
        )}
      </>
    );
    const adminMeta = (p, posOverride) => {
      let pos = posOverride || p?.position || '';
      // Ignore a seat reference that does not match the live positions map.
      if (pos && !posOverride && p?.id && gameState.positions?.[pos] !== p.id) pos = '';
      const teamCls = pos ? (['N', 'S'].includes(pos) ? 'team-ns' : 'team-ew') : '';
      const teamLabel = pos ? (teamCls === 'team-ns' ? 'N+S' : 'E+W') : '';
      let count = 0;
      if (pos && p) {
        const pp = posOverride && p.position !== pos ? { ...p, position: pos } : p;
        count = seatCardCount(pp, pos, vacatedAt(pos));
      }
      const teamKey = pos ? (teamCls === 'team-ns' ? 'N-S' : 'E-W') : null;
      let won = p?.wonPoints || 0;
      let games = p?.gamesPlayed || 0;
      if (handAward && pos) {
        games += 1;
        if (teamKey === handAward.winnerTeam) won += handAward.pts;
      }
      return { pos, teamCls, teamLabel, count, won, games };
    };
    const renderAdminHand = (count, teamCls) => {
      if (!count) return <span className="ac-hand-empty" aria-hidden="true" />;
      return (
        <span className={`ac-hand-count${teamCls ? ' ' + teamCls : ''}`} title={`${count} ${count === 1 ? 'card' : 'cards'}`}>
          <span className="ac-hand-pips">
            {Array.from({ length: Math.min(count, 6) }).map((_, i) => (
              <span key={i} className="ac-hand-pip" />
            ))}
          </span>
          <span className="ac-hand-num">{count}</span>
        </span>
      );
    };
    const hostMeta = adminMeta(hostSeated ? gameState.me : null, hostSeated ? myPos : '');
    const adminPanel = (
      <div className="admin-panel">
        <div className="admin-head">
          <div>
            <h2>Host &amp; Table Controls</h2>
            <p>Player hands stay hidden to the host unless a seat is vacated or timed out.</p>
          </div>
          <div className="admin-head-actions">{controlsMenu}</div>
        </div>
        <div className="ac-grid">
          {/* One unified People list: seat position + coloured hand count on each row */}
          <div className="ac-panel">
            <div className="ac-panel-header">
              <h3>People</h3>
            </div>
            <div className="ac-people-cols" aria-hidden="true">
              <span />
              <span>Player</span>
              <span>Cards</span>
              <span>Won</span>
              <span>Games</span>
              <span>Team</span>
              <span />
            </div>
            <div className="ac-group-label">Host</div>
            <div className={`ac-player-row${hostMeta.teamCls ? ' ' + hostMeta.teamCls : ''}`}>
              <span className={`ac-pos-badge ${hostMeta.teamCls || 'empty'}`} title="Seat">{hostMeta.pos || '–'}</span>
              <span className="ac-name">You <span className="host-tag">HOST</span></span>
              {renderAdminHand(hostMeta.count, hostMeta.teamCls)}
              <span className="ac-stat" title="Points won"><span className="ac-stat-label">Won </span><span className="ac-stat-val">{hostMeta.won}</span></span>
              <span className="ac-stat" title="Games played"><span className="ac-stat-label">Games </span><span className="ac-stat-val">{hostMeta.games}</span></span>
              <span className="ac-team">{hostMeta.teamLabel || 'Unseated'}</span>
              <div className="ac-actions">
                {hostSeated ? (
                  <button className="ac-btn gray" onClick={() => sendOnce('admin_stand')}>Leave Seat</button>
                ) : (
                  ['N','S','E','W'].filter(seatOpenFor).map(pos => (
                    <button key={pos} className="ac-btn green pos"
                      onClick={() => sendOnce('admin_sit', { position: pos })}>
                      {pos}
                    </button>
                  ))
                )}
              </div>
            </div>
            <div className="ac-group-label">Bots</div>
            {allBots.length === 0 ? (
              <div className="ac-empty">No bots</div>
            ) : (
              allBots.map(b => {
                const meta = adminMeta(b);
                return (
                  <div key={b.id} className={`ac-player-row${meta.teamCls ? ' ' + meta.teamCls : ''}`}>
                    <span className={`ac-pos-badge ${meta.teamCls || 'empty'}`} title="Seat">{meta.pos || '–'}</span>
                    <span className="ac-name">{b.name}<span className="bot-tag">BOT</span>{b.online === false ? <span className="offline-tag">reconnecting</span> : null}</span>
                    {renderAdminHand(meta.count, meta.teamCls)}
                    <span className="ac-stat" title="Points won"><span className="ac-stat-label">Won </span><span className="ac-stat-val">{meta.won}</span></span>
                    <span className="ac-stat" title="Games played"><span className="ac-stat-label">Games </span><span className="ac-stat-val">{meta.games}</span></span>
                    <span className="ac-team">{meta.teamLabel || 'Unseated'}</span>
                    <div className="ac-actions">
                      {!b.position && !tableFull && ['N','S','E','W'].filter(seatOpenFor).map(pos => (
                        <button key={pos} className="ac-btn green pos"
                          onClick={() => {
                            if (botSpectators.find(s=>s.id===b.id)) sendOnce('promote_to_player', { spectatorId: b.id, position: pos });
                            else sendOnce('assign_position', { playerId: b.id, position: pos });
                          }}>
                          {pos}
                        </button>
                      ))}
                      {b.position && isAdmin && b.id !== playerId ? (
                        <button className="ac-btn red pos" title="Return to the bot pool"
                          onClick={() => sendOnce('kick_player', { targetId: b.id })}>✕</button>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
            {openSeats.length > 0 && !hasBenchBot && (
              <div className="ac-player-row">
                <span className="ac-pos-badge empty" title="Seat">–</span>
                <span className="ac-name">New bot <span className="bot-tag">BOT</span></span>
                {renderAdminHand(0, '')}
                <span className="ac-stat" title="Points won"><span className="ac-stat-label">Won </span><span className="ac-stat-val">0</span></span>
                <span className="ac-stat" title="Games played"><span className="ac-stat-label">Games </span><span className="ac-stat-val">0</span></span>
                <span className="ac-team">Unseated</span>
                <div className="ac-actions">
                  {openSeats.map(pos => (
                    <button key={pos} className="ac-btn green pos"
                      onClick={() => sendOnce('seat_bot', { position: pos })}>
                      {pos}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="ac-group-label">Observers</div>
            {observers.length === 0 ? (
              <div className="ac-empty">None</div>
            ) : (
              observers.map(s => {
                const meta = adminMeta(s);
                return (
                  <div key={s.id} className={`ac-player-row${meta.teamCls ? ' ' + meta.teamCls : ''}`}>
                    <span className={`ac-pos-badge ${meta.teamCls || 'empty'}`} title="Seat">{meta.pos || '–'}</span>
                    <span className="ac-name">{s.name}{s.isBot ? <span className="bot-tag">BOT</span> : null}</span>
                    {renderAdminHand(meta.count, meta.teamCls)}
                    <span className="ac-stat" title="Points won"><span className="ac-stat-label">Won </span><span className="ac-stat-val">{meta.won}</span></span>
                    <span className="ac-stat" title="Games played"><span className="ac-stat-label">Games </span><span className="ac-stat-val">{meta.games}</span></span>
                    <span className="ac-team">{meta.teamLabel || 'Unseated'}</span>
                    <div className="ac-actions">
                      {(!s.position || canReseatHuman) && ['N','S','E','W'].filter(seatOpenFor).map(pos => (
                        <button key={pos} className="ac-btn green pos"
                          onClick={() => {
                            if (players.some(p => p.id === s.id)) sendOnce('assign_position', { playerId: s.id, position: pos });
                            else sendOnce('promote_to_player', { spectatorId: s.id, position: pos });
                          }}>
                          {pos}
                        </button>
                      ))}
                      {isAdmin && s.id !== playerId && players.some(p => p.id === s.id) && (
                        <button className="ac-btn red pos" title={s.position ? 'Leave seat' : 'Remove from table'}
                          onClick={() => sendOnce('kick_player', { targetId: s.id })}>✕</button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Live Tricks + Scores */}
        <div className="ac-panel ac-wide">
          <h3>Tricks &amp; Scores <span className="ac-panel-sub">(live)</span></h3>
          {(gameState.trickHistory?.length > 0 || gameState.currentTrick?.length > 0) ? (
            <div className="ac-trick-table ac-review-style">
              <div className="ac-trick-table-header">
                <span className="ac-tt-trick">Trick</span>
                <span className="ac-tt-pts">Team Totals</span>
                {trickOrder.map(pos => {
                  const pn = players.find(x => x.position === pos);
                  return (
                    <span key={pos} className="ac-tt-card">{pn?.name || POSITION_NAMES[pos]}{gameState.declarer?.position === pos && gameState.trumpSuit ? <span className={`trump-suit ${gameState.trumpSuit === '♥' || gameState.trumpSuit === '♦' ? 'red' : ''}`}>{gameState.trumpSuit}</span> : null}</span>
                  );
                })}
              </div>
              {gameState.currentTrick?.length > 0 && (
                <div className="ac-trick-table-row current">
                  <span className="ac-tt-trick">{gameState.trickNumber + 1}*</span>
                  <span className="ac-tt-pts team-totals">
                    <span className="team-total pending">…</span>
                  </span>
                  {trickOrder.map(pos => {
                    const entry = gameState.currentTrick.find(t => t.position === pos);
                    const isCurrentLeader = gameState.currentTrick.length > 0 && gameState.currentTrick[0]?.position === pos;
                    return (
                      <span key={pos} className="ac-tt-card">
                        {miniCard(entry?.card, false, isCurrentLeader)}
                        {!entry?.card && <span className="ac-empty" style={{ padding: 0 }}>·</span>}
                      </span>
                    );
                  })}
                </div>
              )}
              {buildTrickRows(gameState.trickHistory).map((r, i) => {
                const winnerIdx = r.t.cards.findIndex(c => c.position === r.winnerPosition);
                return (
                  <div key={i} className={`ac-trick-table-row${r.winner === 'N-S' ? ' win-ns' : ' win-ew'}`}>
                    <span className="ac-tt-trick">{r.t.trickNumber + 1}</span>
                    <span className="ac-tt-pts team-totals">
                      <span className="team-total">{r.winner === 'N-S' ? `+${r.ns}` : `+${r.ew}`}</span>
                    </span>
                  {trickOrder.map(pos => {
                    const entry = r.t.cards.find(c => c.position === pos);
                    const isWinner = entry && winnerIdx !== -1 && r.t.cards[winnerIdx].position === pos;
                    const isLeader = r.leaderPosition === pos;
                    return (
                      <span key={pos} className="ac-tt-card">
                        {miniCard(entry?.card, isWinner, isLeader)}
                        {!entry?.card && <span className="ac-empty" style={{ padding: 0 }}>—</span>}
                      </span>
                    );
                  })}

                  </div>
                );
              })}
            </div>
          ) : (
            <div className="ac-empty">No tricks yet — waiting for play to start</div>
          )}
        </div>
        {/* Hand Log — the complete trace of the current/latest hand */}
        {showHandLog && (
        <div className="ac-panel ac-wide">
          <h3>Hand Log <span className="ac-panel-sub">(debug)</span></h3>

          {log ? (
            <>
              <div className="hl-summary">
                Hand {log.handNumber} · {log.declarer} declared {log.bid || '—'}
                {log.trumpSuit ? ` · trump ${log.trumpSuit}` : ' · trump not chosen'}
                {log.reservedTrump ? ` (reserved ${log.reservedTrump})` : ''}
                {log.result ? ` · made ${log.result.declarerHCP}/${log.result.required} HCP` : ' · in progress'}
              </div>
              {log.seats && (
                <div className="hl-seats">
                  {Object.entries(log.seats).map(([pos, s]) => (
                    <span key={pos} className="hl-seat">
                      {POSITION_NAMES[pos] || pos} ({s.name || '?'}) bid {s.bid === undefined ? '—' : (s.bid === 'pass' ? 'pass' : s.bid)} · {s.handSize} cards
                    </span>
                  ))}
                </div>
              )}
              <div className="hl-plays">
                {log.plays.length === 0
                  ? <div className="ac-empty">No cards played yet</div>
                  : log.plays.map((p, i) => (
                      <div key={i} className={'hl-play' + (p.kind !== 'card' ? ' special' : '')}>
                        <span className="hl-trick">T{p.trick}</span>
                        <span className="hl-pos">{p.position}</span>
                        <span className="hl-card">{p.card}</span>
                        <span className="hl-note">
                          {p.kind === 'reserved_trump'
                            ? 'reserved trump played'
                            : p.kind === 'ask_trump'
                            ? 'revealed trump'
                            : `${p.handAfter} left`}
                        </span>
                      </div>
                    ))}
              </div>
              {(log.integrity?.length > 0 || log.result) && (
                <div className="hl-events">
                  {log.integrity?.map((e, i) => (
                    <div key={i} className="hl-event">
                      {e.reason} · missing {e.missingCards}
                      {(e.repairs || []).map((r, j) => (
                        <span key={j} className="hl-repair"> → {r.position} got back {r.card}</span>
                      ))}
                      {e.unrecovered > 0 && <span className="hl-bad"> · {e.unrecovered} unresolved</span>}
                    </div>
                  ))}
                  {log.result && (
                    <div className="hl-event">
                      {log.result.tricks.length} tricks
                      {log.result.declarerTeam} {log.result.made ? 'made' : 'failed'} it
                    </div>
                  )}
                </div>
              )}
              {gameState.handIntegrity && !gameState.handIntegrity.ok && (
                <div className="hl-event hl-bad">
                  Card audit not clean: {gameState.handIntegrity.shortSeats.map(s => `${s.position} has ${s.counted}/${s.expected}`).join(', ') || 'see log'}
                </div>
              )}
            </>
          ) : (
            <div className="ac-empty">No hand log yet</div>
          )}
        </div>
        )}
      </div>
    );

    return (
      <div
        className={`admin-sheet-backdrop${mobileAdminOpen ? ' open' : ''}`}
        onClick={() => setMobileAdminOpen(false)}
      >
        <div className="admin-sheet" onClick={(e) => e.stopPropagation()}>
          <div className="admin-sheet-head">
            <span>Host controls</span>
            <button
              type="button"
              className="admin-sheet-close"
              onClick={() => setMobileAdminOpen(false)}
              aria-label="Close host controls"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
          {adminPanel}
        </div>
      </div>
    );
  }

  const stuckSeat = gameState.stuckSeat;

  const renderStatusMessages = (compact) => {
    if (!socketConnected) return <span>Reconnecting…</span>;
    return (
      <>
        {error && <span>{error}</span>}
        {stuckSeat && (
          <span className="stuck-msg">
            {stuckSeat.name} has no cards left
          </span>
        )}
        {gameState.redealPending && (
          <span className="redeal-msg">
            All trumps in one team — redeal
            {gameState.redealCount > 0 && <span className="redeal-count"> ({gameState.redealCount} so far)</span>}
          </span>
        )}
        {timedOut && (
          <span className="timeout-msg">
            {timedOut.playerId ? `${timedOut.playerName} timed out` : `${timedOut.playerName} needs you`}
          </span>
        )}
        {compact && isPlaying && isMyTurn && !isSpectator && ledSuit && (
          <span className="mobile-follow-hint">
            Follow <strong>{ledSuit} {SUIT_NAMES[ledSuit] || ''}</strong> or tap a card
          </span>
        )}
        {compact && isPlaying && isMyTurn && !isSpectator && !ledSuit && (
          <span className="mobile-follow-hint">Your turn — tap a card to lead</span>
        )}
        {currentActionText && !(compact && isMyTurn && isPlaying && !isSpectator) && <span className="current-action-msg">{currentActionText}</span>}
        {isMyTurn && isPlaying && !isSpectator && !compact && <span className="your-turn-msg">Your turn!</span>}
      </>
    );
  };

  const myTeam = me?.team || (myPos ? (['N', 'S'].includes(myPos) ? 'N-S' : 'E-W') : null);
  const hasAnyMessage = !!(currentActionText || !socketConnected || error || gameState.redealPending || timedOut || stuckSeat || (isMyTurn && isPlaying && !isSpectator));
  const myTurnHighlight = !!(!isSpectator && ((isTrump && isDeclarer) || (isMyTurn && (isPlaying || isBidding))));
  const dockTeamClass = myTeam === 'N-S' ? ' team-ns' : (myTeam === 'E-W' ? ' team-ew' : '');
  const mobileStatus = (
    <div
      className={`status-bar${!hasAnyMessage ? ' status-placeholder' : ''}${hasAnyMessage && error ? ' error' : ''}`}
      aria-hidden={!hasAnyMessage}
    >
      <div className="status-messages">
        {hasAnyMessage ? renderStatusMessages(true) : <span>&nbsp;</span>}
      </div>
    </div>
  );

  const pointsPanel = (
    <div className="slot-stats slot-stats-points" aria-label="Team points">
      <div className="slot-stats-title">Points</div>
      <div className="slot-stat-row team-ns"><span className="slot-stat-team">N+S</span><span className="slot-stat-val">{nsScore}</span></div>
      <div className="slot-stat-row team-ew"><span className="slot-stat-team">E+W</span><span className="slot-stat-val">{ewScore}</span></div>
    </div>
  );

  const hcpPanel = (
    <div className="slot-stats slot-stats-hcp" aria-label="Team HCP">
      <div className="slot-stats-title">HCP</div>
      <div className="slot-stat-row team-ns"><span className="slot-stat-team">N+S</span><span className="slot-stat-val">{nsHcp}</span></div>
      <div className="slot-stat-row team-ew"><span className="slot-stat-team">E+W</span><span className="slot-stat-val">{ewHcp}</span></div>
      {isPlaying && <div className="slot-stat-row slot-stat-pot"><span className="slot-stat-team">Pot</span><span className="slot-stat-val">{potHcp}</span></div>}
    </div>
  );

  const shortStatus = isPlaying
    ? null
    : isBidding ? 'Bidding'
      : isTrump ? 'Trump pick'
        : gameState.state === 'waiting' ? `Waiting ${seatedCount}/4`
          : gameState.state === 'cut' ? 'Cut'
            : gameState.state === 'redeal_pending' ? 'Redeal'
              : gameState.state === 'hand_review' ? 'Review'
                : gameState.state === 'game_over' ? 'Game over'
                  : gameState.state;

  const roundPanel = (
    <div className="slot-stats slot-info slot-info-round" aria-label="Round information">
      <div className="slot-stats-title">Round</div>
      <div className="slot-stat-row"><span className="slot-info-label">{isPlaying ? 'Hand' : 'State'}</span><span className="slot-stat-val">{isPlaying ? `${gameState.handNumber} · T${gameState.trickNumber + 1}/6` : shortStatus}</span></div>
      <div className="slot-stat-row"><span className="slot-info-label">Dealer</span><span className="slot-stat-val">{dealerName || '—'}</span></div>
      <div className="slot-stat-row"><span className="slot-info-label">Declarer</span><span className="slot-stat-val">{declarerName || '—'}</span></div>
      <div className="slot-stat-row"><span className="slot-info-label">Bid</span><span className="slot-stat-val">{highestBid || '—'}</span></div>
    </div>
  );

  const contractPanel = (
    <div className="slot-stats slot-info slot-info-contract" aria-label="Contract information">
      <div className="slot-stats-title">Contract</div>
      <div className="slot-stat-row"><span className="slot-info-label">Trump</span><span className="slot-stat-val">{gameState.trumpSuit ? (
        <span className={`trump-suit ${gameState.trumpSuit === '♥' || gameState.trumpSuit === '♦' ? 'red' : ''}`}>{gameState.trumpSuit}</span>
      ) : (isPlaying || isTrump || gameState.state === 'redeal_pending') ? 'Hidden' : '—'}</span></div>
      <div className="slot-stat-row"><span className="slot-info-label">Need</span><span className="slot-stat-val">{contractNeed || '—'}</span></div>
      <div className="slot-stat-row"><span className="slot-info-label">Made</span><span className="slot-stat-val">{declarerTeamPos ? (gameState.teamPoints?.[declarerTeamPos] || 0) : '—'}</span></div>
    </div>
  );

  return (
    <div className="design-shell game-shell">
      {renderTopBar('game')}

      <main className="game-main">
        <div className="table-rail">
          <div className="table-felt">
            <div className="felt-middle">
              <div className="trick-well">
                <div className="table-slots">
                  {roundPanel}
                  {contractPanel}
                  {pointsPanel}
                  {hcpPanel}
                  {gameState.trumpRevealed && gameState.trumpSuit ? (
                    <div className={`center-marker trump-center ${gameState.trumpSuit === '♥' || gameState.trumpSuit === '♦' ? 'red' : 'black'}`}>
                      <span className="center-glyph">{gameState.trumpSuit}</span>
                      <span className="center-label">Trump</span>
                    </div>
                  ) : isPlaying && ledSuit ? (
                    <div className="center-marker lead-center">
                      <span className="center-glyph">{ledSuit}</span>
                      <span className="center-label">Lead</span>
                    </div>
                  ) : null}
                  {showFlowAction && (
                    <div className="center-flow-action">
                      {gameState.state === 'waiting' && (!tableFull ? (
                        <span className="slot-action-item">
                          <button className="table-flow-btn" disabled={!assignSeatsEnabled}
                            onClick={() => sendOnce('assign_seats')}>Assign Seats</button>
                          {!isAdmin && <span className="slot-flow-hint">admin only</span>}
                        </span>
                      ) : (
                        <span className="slot-action-item">
                          <button className="table-flow-btn" disabled={!canStartFlow || humanSeated < 1}
                            onClick={() => sendOnce('start_game')}>Determine Dealer</button>
                          {(!canStartFlow || humanSeated < 1) && <span className="slot-flow-hint">seated human required</span>}
                        </span>
                      ))}
                      {gameState.state === 'cut' && (
                        <span className="slot-action-item">
                          <button className="table-flow-btn" disabled={!canStartFlow}
                            onClick={() => sendOnce('cut_done')}>Start Game</button>
                          {!canStartFlow && <span className="slot-flow-hint">seated players only</span>}
                        </span>
                      )}
                      {gameState.redealPending && (
                        <span className="slot-action-item">
                          <button className="table-flow-btn" disabled={!canStartFlow}
                            onClick={() => sendOnce('redeal')}>Redeal</button>
                        </span>
                      )}
                    </div>
                  )}
                  {isBidding && (
                    <div className="bidding-board">
                      <div className="bidding-board-title">Bidding{gameState.highestBid ? ` · ${gameState.highestBid}` : ''}</div>
                      {isMyTurn || (isAdmin && (vacatedTurnPos || timedOutTurn)) ? (
                        <>
                          {isAdmin && (vacatedPlayer || timedOutTurn) && <div className="bidding-board-sub">for {curPlayer?.name}</div>}
                          {isMyTurn && (
                            <div className="bid-buttons compact">
                              <button onClick={() => sendOnce('bid', { bid: 'pass' })} className="bid-pass">Pass</button>
                              <div className="bid-stepper">
                                <button onClick={() => setIncBid(v => Math.min(v + 10, 200))} className="bid-arrow up" aria-label="Increase bid">▲</button>
                                <button onClick={placeMyBid} className="bid-inc">{incBid}</button>
                                <button onClick={() => setIncBid(v => Math.max(Math.max(50, (highestBid || 0) + 10), v - 10))} className="bid-arrow down" aria-label="Decrease bid">▼</button>
                              </div>
                            </div>
                          )}
                          {isAdmin && (vacatedPlayer || timedOutTurn) && (
                            <div className="bid-buttons compact">
                              {vacatedPlayer && (
                                <div className="bid-stepper">
                                  <button onClick={() => setIncBid(v => Math.min(v + 10, 200))} className="bid-arrow up" aria-label="Increase bid">▲</button>
                                  <button onClick={() => sendOnce('admin_play', { position: vacatedPlayer.position, card: incBid })} className="bid-inc">{incBid}</button>
                                  <button onClick={() => setIncBid(v => Math.max(Math.max(50, (highestBid || 0) + 10), v - 10))} className="bid-arrow down" aria-label="Decrease bid">▼</button>
                                </div>
                              )}
                              {timedOutTurn && (
                                <div className="bid-stepper">
                                  <button onClick={() => setIncBid(v => Math.min(v + 10, 200))} className="bid-arrow up" aria-label="Increase bid">▲</button>
                                  <button onClick={() => { setTimedOut(null); sendOnce('admin_play', { targetId: timedOutHand.playerId, card: incBid }); }} className="bid-inc">{incBid}</button>
                                  <button onClick={() => setIncBid(v => Math.max(Math.max(50, (highestBid || 0) + 10), v - 10))} className="bid-arrow down" aria-label="Decrease bid">▼</button>
                                </div>
                              )}
                              <button onClick={() => {
                                const payload = vacatedPlayer
                                  ? { position: vacatedPlayer.position, card: 'pass' }
                                  : { targetId: timedOutHand.playerId, card: 'pass' };
                                setTimedOut(null);
                                sendOnce('admin_play', payload);
                              }} className="bid-pass">Pass</button>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="bid-buttons compact">
                          <button className="bid-pass" disabled>Pass</button>
                          <div className="bid-stepper">
                            <button className="bid-arrow up" disabled aria-label="Increase bid">▲</button>
                            <button className="bid-inc" disabled>{incBid}</button>
                            <button className="bid-arrow down" disabled aria-label="Decrease bid">▼</button>
                          </div>
                        </div>
                      )}
                      <div className="bid-summary compact">{players.map(p => <span key={p.id || p.position} className="bid-summary-item">{p.position}:{p.bid || '—'}</span>)}</div>
                    </div>
                  )}
                  {['n','e','s','w'].map(side => {
                    const pos = side === 'n' ? posOrder[0] : side === 'e' ? posOrder[1] : side === 's' ? posOrder[2] : posOrder[3];
                    const p = playerAtPos(pos);
                    const v = vacatedAt(pos);
                    const cutEntry = (gameState.cutCards || []).find(c => c.position === pos);
                    const myCut = me?.position === pos && me.cutCard ? { card: me.cutCard, name: me.name } : null;
                    const cutCard = cutEntry?.card || myCut?.card || null;
                    const trickEntry = (shownTrick || []).find(t => t.position === pos);
                    const trickCard = trickEntry?.card || null;
                    const card = cutCard || trickCard;
                    const assigned = !!(gameState.positions?.[pos] || p || cutEntry || myCut);
                    const name = p?.name || cutEntry?.name || myCut?.name || (assigned ? POSITION_NAMES[pos] : '');
                    const bidVal = isBidding && p ? (p.bid === 'pass' ? 'Pass' : (p.bid != null ? p.bid : '—')) : null;
                    const slotTeam = p?.team || v?.team || (['N', 'S'].includes(pos) ? 'N-S' : 'E-W');
                    const slotCards = seatCardCount(p, pos, v);
                    const slotMe = me?.position === pos || (p && p.id === playerId);
                    const slotActive = curPlayer && curPlayer.position === pos && (isPlaying || isBidding || isTrump);
                    const hasSlotPlayer = !!(p || cutEntry || myCut);
                    return (
                      <div key={side} className={`t-slot t-slot-${side}`}>
                        {hasSlotPlayer && (
                          <div
                            className={`t-slot-player team-${slotTeam === 'N-S' ? 'ns' : 'ew'}${slotActive ? ' active' : ''}${slotMe ? ' me' : ''}`}
                            title={`${name} · ${POSITION_NAMES[pos]} · ${seatRole(pos)}${slotCards ? ` · ${slotCards} cards` : ''}`}
                          >
                            <span className="t-slot-dot" aria-hidden="true" />
                            <span className="t-slot-name">{slotMe ? 'You' : name}</span>
                            {slotCards > 0 && (
                              <span className="t-slot-hand" aria-label={`${slotCards} cards`}>
                                {Array.from({ length: Math.min(slotCards, 6) }).map((_, pi) => (
                                  <span key={pi} className="t-slot-pip" />
                                ))}
                              </span>
                            )}
                          </div>
                        )}
                        {name && (card || bidVal !== null) ? <div className="t-slot-name desktop-slot-name">{name}</div> : null}
                        {side === 's' && hasSlotActions && (
                          <div className="t-slot-action">
                            {showTakeOver && (
                              <span className="slot-action-item">
                                <button className="table-flow-btn"
                                  onClick={() => { setTimedOut(null); sendOnce('admin_play', { targetId: timedOut.playerId }); }}>Take Over</button>
                              </span>
                            )}
                            {showAskTrump && (
                              <button className="action-btn trump-slot-btn" onClick={() => sendOnce('ask_trump')}>
                                <span className="material-symbols-outlined">visibility</span>
                                Ask Trump
                              </button>
                            )}
                            {showPlayTrump && (
                              <button className="action-btn trump-slot-btn" onClick={() => sendOnce('play_trump')}>Play Trump</button>
                            )}
                          </div>
                        )}
                        <div className="t-slot-card">
                          {card ? renderCard(card, true) : bidVal !== null ? <div className="t-slot-bid">{bidVal}</div> : <div className="t-slot-outline" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className={`action-dock${myTurnHighlight ? ' my-turn' + dockTeamClass : ''}`}>
        <div className="dock-inner">
          {mobileStatus}
          <div className="my-area">
            {timedOutHand ? renderTimedOut() : (
              vacatedDockPos ? renderVacated(vacatedDockPos) : (
                (isAdmin && !isSpectator && !myPos) ? (
                  <div style={{ minHeight: 30 }} />
                ) : isSpectator ? (
                  <div className="spectator-label">Observing</div>
                ) : (
                  <div className="my-hand hand-row">
                    {sortHand(me?.hand).map((c, i) => {
                      const canChooseTrump = isTrump && isDeclarer;
                      const canPlay = canChooseTrump || (isMyTurn && isPlaying && !isBidding && !isTrump);
                      return (
                        <button key={i} className={`hand-card${canPlay ? ' playable' : ''}`}
                          disabled={!canPlay}
                          onClick={() => {
                            if (canChooseTrump) sendOnce('choose_trump', { card: { suit: c.suit, rank: c.rank } });
                            else if (canPlay) sendOnce('play', { card: { suit: c.suit, rank: c.rank } });
                          }}>
                          {renderCard(c)}
                        </button>
                      );
                    })}
                  </div>
                )
              )
            )}
            {isDeclarer && isPlaying && gameState.trumpCard && !gameState.trumpRevealed && (
              <div className="trump-reserved">
                {renderCard(gameState.trumpCard)}
                <span className="trump-reserved-label">TRUMP</span>
              </div>
            )}
          </div>
          {isAdmin && !isSpectator && (
            <button
              type="button"
              className="mobile-admin-toggle"
              aria-expanded={mobileAdminOpen}
              onClick={() => setMobileAdminOpen(true)}
            >
              <span className="material-symbols-outlined">tune</span>
              <span>Host controls</span>
            </button>
          )}
        </div>
      </footer>

      {/* Center stage overlays: only when the admin is choosing trump for a vacated/timed-out declarer */}
      <div className="center-stage">
        {isTrump && isAdmin && (declarerVacated || timedOutDeclarer) && (
          <div className="overlay active">
            <h3>Select Trump</h3>
            {declarerVacated ? (
              <div>
                <p className="overlay-sub">Choose trump for {declarerVacated.playerName}</p>
                <div className="trump-cards">
                  {(declarerVacated.hand || []).map((c, i) => (
                    <button key={i} className="card-btn" onClick={() => sendOnce('admin_play', { position: declarerVacated.position, card: { suit: c.suit, rank: c.rank } })}>
                      {renderCard(c)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <p className="overlay-sub">Choose trump for {timedOutHand.playerName}</p>
                <div className="trump-cards">
                  {(timedOutHand.hand || []).map((c, i) => (
                    <button key={i} className="card-btn" onClick={() => { setTimedOut(null); sendOnce('admin_play', { targetId: timedOutHand.playerId, card: { suit: c.suit, rank: c.rank } }); }}>
                      {renderCard(c)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Host controls popup */}
      {renderAdminSheet()}
      {renderSiteFooter(true)}
    </div>
  );
}

export default App;
