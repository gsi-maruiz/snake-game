import { useState, useEffect, useCallback, useRef } from 'react';

const GRID_SIZE = 20;
const CELL_SIZE = 25;
const INITIAL_SPEED = 150;
const SHADOW_DELAY = 15; // Shadow follows 15 moves behind
const COIN_COUNT = 3;
const CURSE_TIME_LIMIT = 5; // 5 seconds to get a golden coin

const DIRECTIONS = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

const OPPOSITE_DIRECTIONS = {
  ArrowUp: 'ArrowDown',
  ArrowDown: 'ArrowUp',
  ArrowLeft: 'ArrowRight',
  ArrowRight: 'ArrowLeft',
};

function SnakeGame() {
  const [snake, setSnake] = useState([{ x: 10, y: 10 }]);
  const [coins, setCoins] = useState([]);
  const [direction, setDirection] = useState('ArrowRight');
  const [gameStatus, setGameStatus] = useState('idle');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [speed, setSpeed] = useState(INITIAL_SPEED);

  // Shadow Snake feature - stores the path history
  const [pathHistory, setPathHistory] = useState([]);
  const [shadowSnake, setShadowSnake] = useState([]);
  const [shadowEnabled, setShadowEnabled] = useState(true);

  // Curse timer feature
  const [cursed, setCursed] = useState(false);
  const [curseTimeLeft, setCurseTimeLeft] = useState(0);
  const curseTimerRef = useRef(null);

  const directionRef = useRef(direction);
  const gameLoopRef = useRef(null);

  // Generate multiple coins (1 good, 1 poison, 1 curse)
  const generateCoins = useCallback((currentSnake, currentShadow = [], existingCoins = []) => {
    const newCoins = [];
    const occupiedPositions = [
      ...currentSnake,
      ...currentShadow,
      ...existingCoins,
    ];

    // Coin types: 0=good, 1=poison, 2=curse
    const coinTypes = ['good', 'poison', 'curse'];

    while (newCoins.length < COIN_COUNT) {
      let newCoin;
      let attempts = 0;
      do {
        newCoin = {
          x: Math.floor(Math.random() * GRID_SIZE),
          y: Math.floor(Math.random() * GRID_SIZE),
          id: Date.now() + newCoins.length + Math.random(),
          type: coinTypes[newCoins.length] || 'good',
        };
        attempts++;
      } while (
        attempts < 100 &&
        [...occupiedPositions, ...newCoins].some(
          pos => pos.x === newCoin.x && pos.y === newCoin.y
        )
      );

      if (attempts < 100) {
        newCoins.push(newCoin);
        occupiedPositions.push(newCoin);
      }
    }
    return newCoins;
  }, []);

  // Reset game to initial state
  const resetGame = useCallback(() => {
    const initialSnake = [{ x: 10, y: 10 }];
    setSnake(initialSnake);
    setCoins(generateCoins(initialSnake));
    setDirection('ArrowRight');
    directionRef.current = 'ArrowRight';
    setScore(0);
    setGameStatus('idle');
    setPathHistory([]);
    setShadowSnake([]);
    setCursed(false);
    setCurseTimeLeft(0);
    if (curseTimerRef.current) {
      clearInterval(curseTimerRef.current);
      curseTimerRef.current = null;
    }
  }, [generateCoins]);

  // Initialize coins on first render
  useEffect(() => {
    if (coins.length === 0) {
      setCoins(generateCoins([{ x: 10, y: 10 }]));
    }
  }, [coins.length, generateCoins]);

  // Curse timer effect
  useEffect(() => {
    if (cursed && gameStatus === 'playing') {
      curseTimerRef.current = setInterval(() => {
        setCurseTimeLeft(prev => {
          if (prev <= 1) {
            // Time's up! Game over
            setGameStatus('gameOver');
            setHighScore(current => Math.max(current, score));
            setCursed(false);
            clearInterval(curseTimerRef.current);
            curseTimerRef.current = null;
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => {
        if (curseTimerRef.current) {
          clearInterval(curseTimerRef.current);
          curseTimerRef.current = null;
        }
      };
    }
  }, [cursed, gameStatus, score]);

  // Pause curse timer when game is paused
  useEffect(() => {
    if (gameStatus === 'paused' && curseTimerRef.current) {
      clearInterval(curseTimerRef.current);
      curseTimerRef.current = null;
    }
  }, [gameStatus]);

  const startGame = () => {
    if (gameStatus === 'idle' || gameStatus === 'gameOver') {
      resetGame();
      setGameStatus('playing');
    }
  };

  const pauseGame = () => {
    if (gameStatus === 'playing') {
      setGameStatus('paused');
    }
  };

  const resumeGame = () => {
    if (gameStatus === 'paused') {
      setGameStatus('playing');
    }
  };

  const restartGame = () => {
    resetGame();
    setGameStatus('playing');
  };

  // Handle keyboard input
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (DIRECTIONS[e.key]) {
        e.preventDefault();
        if (OPPOSITE_DIRECTIONS[e.key] !== directionRef.current) {
          setDirection(e.key);
          directionRef.current = e.key;
        }
        if (gameStatus === 'idle') {
          setGameStatus('playing');
        }
      }

      if (e.key === ' ') {
        e.preventDefault();
        if (gameStatus === 'playing') {
          pauseGame();
        } else if (gameStatus === 'paused') {
          resumeGame();
        } else if (gameStatus === 'idle' || gameStatus === 'gameOver') {
          restartGame();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameStatus]);

  // Game loop
  useEffect(() => {
    if (gameStatus !== 'playing') {
      if (gameLoopRef.current) {
        clearInterval(gameLoopRef.current);
        gameLoopRef.current = null;
      }
      return;
    }

    gameLoopRef.current = setInterval(() => {
      setSnake(currentSnake => {
        const head = currentSnake[0];
        const dir = DIRECTIONS[directionRef.current];
        const newHead = {
          x: head.x + dir.x,
          y: head.y + dir.y,
        };

        // Check wall collision
        if (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE) {
          setGameStatus('gameOver');
          setHighScore(prev => Math.max(prev, score));
          return currentSnake;
        }

        // Check self collision
        if (currentSnake.some(segment => segment.x === newHead.x && segment.y === newHead.y)) {
          setGameStatus('gameOver');
          setHighScore(prev => Math.max(prev, score));
          return currentSnake;
        }

        // Check shadow collision (unique feature!)
        if (shadowEnabled && shadowSnake.some(segment => segment.x === newHead.x && segment.y === newHead.y)) {
          setGameStatus('gameOver');
          setHighScore(prev => Math.max(prev, score));
          return currentSnake;
        }

        let newSnake = [newHead, ...currentSnake];

        // Check coin collision - collect any coin we touch
        const collectedCoin = coins.find(coin => coin.x === newHead.x && coin.y === newHead.y);

        if (collectedCoin) {
          if (collectedCoin.type === 'poison') {
            // Poison coin: reduce score and shrink snake
            setScore(prev => Math.max(0, prev - 5));
            // Remove 2 segments (1 from not growing + 1 extra shrink)
            newSnake.pop(); // Normal movement
            if (newSnake.length > 1) {
              newSnake.pop(); // Extra shrink from poison
            }
          } else if (collectedCoin.type === 'curse') {
            // Curse coin: start 5 second timer
            setCursed(true);
            setCurseTimeLeft(CURSE_TIME_LIMIT);
            newSnake.pop(); // Normal movement, no growth
          } else {
            // Good coin: increase score (snake grows by not popping)
            setScore(prev => prev + 10);
            // If cursed, collecting good coin removes the curse!
            setCursed(false);
            setCurseTimeLeft(0);
            if (curseTimerRef.current) {
              clearInterval(curseTimerRef.current);
              curseTimerRef.current = null;
            }
          }
          // Remove collected coin and generate a new one
          setCoins(currentCoins => {
            const remainingCoins = currentCoins.filter(c => c.id !== collectedCoin.id);
            // Check which types are missing
            const hasPoison = remainingCoins.some(c => c.type === 'poison');
            const hasCurse = remainingCoins.some(c => c.type === 'curse');
            // Generate replacement coin with the missing type
            const newCoinBase = generateCoins(newSnake, shadowSnake, remainingCoins);
            if (newCoinBase[0]) {
              if (!hasPoison) {
                newCoinBase[0].type = 'poison';
              } else if (!hasCurse) {
                newCoinBase[0].type = 'curse';
              } else {
                newCoinBase[0].type = 'good';
              }
            }
            return [...remainingCoins, newCoinBase[0]];
          });
        } else {
          newSnake.pop();
        }

        // Update path history for shadow snake
        setPathHistory(prev => {
          const newHistory = [...prev, { snake: [...newSnake], length: newSnake.length }];

          // Update shadow snake based on history
          if (shadowEnabled && newHistory.length > SHADOW_DELAY) {
            const shadowData = newHistory[newHistory.length - SHADOW_DELAY - 1];
            if (shadowData) {
              // Shadow snake should be the same length as the main snake was at that point
              setShadowSnake(shadowData.snake.slice(0, shadowData.length));
            }
          }

          // Keep only necessary history
          if (newHistory.length > SHADOW_DELAY + 50) {
            return newHistory.slice(-SHADOW_DELAY - 50);
          }
          return newHistory;
        });

        return newSnake;
      });
    }, speed);

    return () => {
      if (gameLoopRef.current) {
        clearInterval(gameLoopRef.current);
      }
    };
  }, [gameStatus, speed, coins, generateCoins, score, shadowSnake, shadowEnabled]);

  const changeSpeed = (newSpeed) => {
    setSpeed(newSpeed);
  };

  const getSpeedLabel = () => {
    if (speed >= 200) return 'Slow';
    if (speed >= 150) return 'Normal';
    if (speed >= 100) return 'Fast';
    return 'Very Fast';
  };

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>Snake Game</h1>
      <p style={styles.subtitle}>with Shadow Snake</p>

      {/* Score display */}
      <div style={styles.scoreBoard}>
        <div style={styles.scoreItem}>
          <span style={styles.scoreLabel}>Score</span>
          <span style={styles.scoreValue}>{score}</span>
        </div>
        <div style={styles.scoreItem}>
          <span style={styles.scoreLabel}>High Score</span>
          <span style={styles.scoreValue}>{highScore}</span>
        </div>
        <div style={styles.scoreItem}>
          <span style={styles.scoreLabel}>Speed</span>
          <span style={styles.scoreValue}>{getSpeedLabel()}</span>
        </div>
        <div style={styles.scoreItem}>
          <span style={styles.scoreLabel}>Shadow</span>
          <span style={{...styles.scoreValue, color: shadowEnabled ? '#9b59b6' : '#555'}}>
            {shadowEnabled ? 'ON' : 'OFF'}
          </span>
        </div>
      </div>

      {/* Game board */}
      <div style={styles.gameBoard}>
        {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, index) => {
          const x = index % GRID_SIZE;
          const y = Math.floor(index / GRID_SIZE);
          const isSnakeHead = snake[0]?.x === x && snake[0]?.y === y;
          const isSnakeBody = snake.slice(1).some(segment => segment.x === x && segment.y === y);
          const goodCoin = coins.find(coin => coin.x === x && coin.y === y && coin.type === 'good');
          const poisonCoin = coins.find(coin => coin.x === x && coin.y === y && coin.type === 'poison');
          const curseCoin = coins.find(coin => coin.x === x && coin.y === y && coin.type === 'curse');
          const isShadowHead = shadowEnabled && shadowSnake[0]?.x === x && shadowSnake[0]?.y === y;
          const isShadowBody = shadowEnabled && shadowSnake.slice(1).some(segment => segment.x === x && segment.y === y);

          let cellStyle = { ...styles.cell };
          if (isSnakeHead) {
            cellStyle = { ...cellStyle, ...styles.snakeHead };
          } else if (isSnakeBody) {
            cellStyle = { ...cellStyle, ...styles.snakeBody };
          } else if (isShadowHead) {
            cellStyle = { ...cellStyle, ...styles.shadowHead };
          } else if (isShadowBody) {
            cellStyle = { ...cellStyle, ...styles.shadowBody };
          } else if (curseCoin) {
            cellStyle = { ...cellStyle, ...styles.curseCoin };
          } else if (poisonCoin) {
            cellStyle = { ...cellStyle, ...styles.poisonCoin };
          } else if (goodCoin) {
            cellStyle = { ...cellStyle, ...styles.coin };
          }

          return <div key={index} style={cellStyle} />;
        })}

        {/* Curse warning */}
        {cursed && gameStatus === 'playing' && (
          <div style={{
            ...styles.curseWarning,
            backgroundColor: curseTimeLeft <= 2 ? 'rgba(231, 76, 60, 0.95)' : 'rgba(142, 68, 173, 0.9)',
          }}>
            CURSED! Get a golden coin in {curseTimeLeft}s!
          </div>
        )}

        {/* Game over overlay */}
        {gameStatus === 'gameOver' && (
          <div style={styles.overlay}>
            <div style={styles.overlayContent}>
              <h2>Game Over!</h2>
              <p>Score: {score}</p>
              {shadowEnabled && shadowSnake.length > 0 && (
                <p style={{color: '#9b59b6', fontSize: '14px'}}>
                  Did your shadow catch you?
                </p>
              )}
              <button style={styles.overlayButton} onClick={restartGame}>
                Play Again
              </button>
            </div>
          </div>
        )}

        {/* Idle/Start overlay */}
        {gameStatus === 'idle' && (
          <div style={styles.overlay}>
            <div style={styles.overlayContent}>
              <h2>Snake Game</h2>
              <p>Use arrow keys to move</p>
              <p style={{color: '#9b59b6', fontSize: '14px', marginTop: '10px'}}>
                Beware of your Shadow!
              </p>
              <button style={styles.overlayButton} onClick={startGame}>
                Start Game
              </button>
            </div>
          </div>
        )}

        {/* Paused overlay */}
        {gameStatus === 'paused' && (
          <div style={styles.overlay}>
            <div style={styles.overlayContent}>
              <h2>Paused</h2>
              <button style={styles.overlayButton} onClick={resumeGame}>
                Resume
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Controls */}
      <div style={styles.controls}>
        <div style={styles.controlGroup}>
          <span style={styles.controlLabel}>Game Controls:</span>
          <button
            style={{
              ...styles.button,
              ...(gameStatus !== 'playing' ? styles.buttonDisabled : {}),
            }}
            onClick={pauseGame}
            disabled={gameStatus !== 'playing'}
          >
            Pause
          </button>
          <button
            style={{
              ...styles.button,
              ...(gameStatus !== 'paused' ? styles.buttonDisabled : {}),
            }}
            onClick={resumeGame}
            disabled={gameStatus !== 'paused'}
          >
            Resume
          </button>
          <button style={styles.button} onClick={restartGame}>
            Restart
          </button>
        </div>

        <div style={styles.controlGroup}>
          <span style={styles.controlLabel}>Speed:</span>
          <button
            style={{
              ...styles.speedButton,
              ...(speed === 200 ? styles.speedButtonActive : {}),
            }}
            onClick={() => changeSpeed(200)}
          >
            Slow
          </button>
          <button
            style={{
              ...styles.speedButton,
              ...(speed === 150 ? styles.speedButtonActive : {}),
            }}
            onClick={() => changeSpeed(150)}
          >
            Normal
          </button>
          <button
            style={{
              ...styles.speedButton,
              ...(speed === 100 ? styles.speedButtonActive : {}),
            }}
            onClick={() => changeSpeed(100)}
          >
            Fast
          </button>
          <button
            style={{
              ...styles.speedButton,
              ...(speed === 50 ? styles.speedButtonActive : {}),
            }}
            onClick={() => changeSpeed(50)}
          >
            Very Fast
          </button>
        </div>

        <div style={styles.controlGroup}>
          <span style={styles.controlLabel}>Shadow Snake:</span>
          <button
            style={{
              ...styles.shadowButton,
              ...(shadowEnabled ? styles.shadowButtonActive : {}),
            }}
            onClick={() => setShadowEnabled(!shadowEnabled)}
          >
            {shadowEnabled ? 'Disable Shadow' : 'Enable Shadow'}
          </button>
        </div>
      </div>

      {/* Instructions */}
      <div style={styles.instructions}>
        <h3>How to Play:</h3>
        <ul>
          <li>Use <strong>Arrow Keys</strong> to control the snake</li>
          <li>Press <strong>Space</strong> to Pause/Resume</li>
          <li>Collect <span style={{color: '#f1c40f'}}>golden coins</span> to grow (+10 points)</li>
          <li>Avoid <span style={{color: '#e74c3c'}}>red poison coins</span> - they shrink you (-5 points)!</li>
          <li><span style={{color: '#8e44ad'}}>Purple curse coins</span> - You have 5 seconds to get a golden coin or DIE!</li>
          <li>Avoid hitting the walls and yourself!</li>
        </ul>
        <h3 style={{color: '#9b59b6', marginTop: '15px'}}>Shadow Snake (Unique Feature!):</h3>
        <ul>
          <li>A <span style={{color: '#9b59b6'}}>purple ghost snake</span> follows your exact path</li>
          <li>It appears after {SHADOW_DELAY} moves with a delay</li>
          <li>If you collide with your shadow, you die!</li>
          <li>Plan your moves carefully - your past haunts you!</li>
        </ul>
      </div>
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: '20px',
    fontFamily: 'Arial, sans-serif',
    backgroundColor: '#1a1a2e',
    minHeight: '100vh',
    color: '#fff',
  },
  title: {
    margin: '0',
    color: '#4ecca3',
    textShadow: '2px 2px 4px rgba(0,0,0,0.3)',
  },
  subtitle: {
    margin: '5px 0 20px 0',
    color: '#9b59b6',
    fontSize: '14px',
    fontStyle: 'italic',
  },
  scoreBoard: {
    display: 'flex',
    gap: '20px',
    marginBottom: '20px',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  scoreItem: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    backgroundColor: '#16213e',
    padding: '10px 20px',
    borderRadius: '8px',
  },
  scoreLabel: {
    fontSize: '12px',
    color: '#888',
    textTransform: 'uppercase',
  },
  scoreValue: {
    fontSize: '24px',
    fontWeight: 'bold',
    color: '#4ecca3',
  },
  gameBoard: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: `repeat(${GRID_SIZE}, ${CELL_SIZE}px)`,
    gridTemplateRows: `repeat(${GRID_SIZE}, ${CELL_SIZE}px)`,
    backgroundColor: '#0f0f23',
    border: '4px solid #4ecca3',
    borderRadius: '8px',
    boxShadow: '0 0 20px rgba(78, 204, 163, 0.3)',
  },
  cell: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    border: '1px solid #1a1a2e',
    boxSizing: 'border-box',
  },
  snakeHead: {
    backgroundColor: '#4ecca3',
    borderRadius: '4px',
    boxShadow: '0 0 10px rgba(78, 204, 163, 0.5)',
  },
  snakeBody: {
    backgroundColor: '#3ba584',
    borderRadius: '2px',
  },
  shadowHead: {
    backgroundColor: 'rgba(155, 89, 182, 0.7)',
    borderRadius: '4px',
    boxShadow: '0 0 15px rgba(155, 89, 182, 0.5)',
  },
  shadowBody: {
    backgroundColor: 'rgba(142, 68, 173, 0.5)',
    borderRadius: '2px',
  },
  coin: {
    backgroundColor: '#f1c40f',
    borderRadius: '50%',
    boxShadow: '0 0 10px rgba(241, 196, 15, 0.6)',
  },
  poisonCoin: {
    backgroundColor: '#e74c3c',
    borderRadius: '50%',
    boxShadow: '0 0 10px rgba(231, 76, 60, 0.6)',
    border: '2px solid #c0392b',
  },
  curseCoin: {
    backgroundColor: '#8e44ad',
    borderRadius: '50%',
    boxShadow: '0 0 15px rgba(142, 68, 173, 0.8)',
    border: '2px solid #5b2c6f',
  },
  curseWarning: {
    position: 'absolute',
    top: '10px',
    left: '50%',
    transform: 'translateX(-50%)',
    backgroundColor: 'rgba(142, 68, 173, 0.9)',
    color: '#fff',
    padding: '10px 20px',
    borderRadius: '8px',
    fontWeight: 'bold',
    fontSize: '18px',
    animation: 'pulse 0.5s infinite',
    zIndex: 10,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '4px',
  },
  overlayContent: {
    textAlign: 'center',
    padding: '30px',
  },
  overlayButton: {
    padding: '12px 30px',
    fontSize: '18px',
    backgroundColor: '#4ecca3',
    color: '#1a1a2e',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    fontWeight: 'bold',
    marginTop: '15px',
  },
  controls: {
    marginTop: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '15px',
  },
  controlGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  controlLabel: {
    fontWeight: 'bold',
    marginRight: '10px',
    minWidth: '120px',
  },
  button: {
    padding: '10px 20px',
    fontSize: '14px',
    backgroundColor: '#4ecca3',
    color: '#1a1a2e',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
    fontWeight: 'bold',
    transition: 'all 0.2s',
  },
  buttonDisabled: {
    backgroundColor: '#555',
    color: '#888',
    cursor: 'not-allowed',
  },
  speedButton: {
    padding: '8px 16px',
    fontSize: '14px',
    backgroundColor: '#16213e',
    color: '#fff',
    border: '2px solid #4ecca3',
    borderRadius: '6px',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  speedButtonActive: {
    backgroundColor: '#4ecca3',
    color: '#1a1a2e',
    fontWeight: 'bold',
  },
  shadowButton: {
    padding: '10px 20px',
    fontSize: '14px',
    backgroundColor: '#16213e',
    color: '#fff',
    border: '2px solid #9b59b6',
    borderRadius: '6px',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  shadowButtonActive: {
    backgroundColor: '#9b59b6',
    color: '#fff',
    fontWeight: 'bold',
  },
  instructions: {
    marginTop: '20px',
    backgroundColor: '#16213e',
    padding: '20px',
    borderRadius: '8px',
    maxWidth: '500px',
  },
};

export default SnakeGame;
