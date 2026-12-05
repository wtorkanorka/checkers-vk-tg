import { useEffect, useCallback, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGame } from '../hooks/useGame';
import { webApp } from '../telegram/webApp';
import Board from '../components/Board';
import GameResult from '../components/GameResult';

export default function GameScreen() {
  const { state, board, selectedField, highlightMoves, isAiThinking, level, startGame, selectField, getHint, surrender } = useGame();
  const navigate = useNavigate();

  const startTimeRef = useRef<number>(performance.now());
  const [showResult, setShowResult] = useState(false);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    webApp.init();
    webApp.showBackButton(true, () => navigate('/'));
  }, [navigate]);

  // Автозапуск партии при монтировании, если ещё нет активной
  useEffect(() => {
    if (!started && state.status === 'in_progress' && state.history.length === 0) {
      startGame(level).then(() => setStarted(true));
    }
  }, [started, startGame, level, state.status, state.history.length]);

  // Если игра окончена — показать результат
  useEffect(() => {
    if (state.status !== 'in_progress') {
      setShowResult(true);
    }
  }, [state.status, setShowResult]);

  const handleSquareClick = useCallback((field: number) => {
    selectField(field);
  }, [selectField]);

  const handleHint = useCallback(() => {
    const hint = getHint();
    if (hint) {
      selectField(hint.from);
      // Несколько задержка, затем сделать ход
      setTimeout(() => {
        // selectField(hint.to) — но лучше просто подсветить, пользователь сам делает ход
      }, 800);
    }
  }, [getHint, selectField]);

  const handleSurrender = useCallback(async () => {
    await surrender();
  }, [surrender]);

  const handlePlayAgain = useCallback(async () => {
    setShowResult(false);
    await startGame(level);
  }, [startGame, level]);

  const handleMenu = useCallback(() => {
    setShowResult(false);
    navigate('/');
  }, [navigate]);

  const sideText = state.sideToMove === 'white' ? 'Ваш ход (белые)' : 'Ход компьютера (чёрные)';

  const resultLabels: Record<'win' | 'loss' | 'draw', string> = {
    win: 'Победа!',
    loss: 'Поражение',
    draw: 'Ничья',
  };

  return (
    <div className="min-h-screen p-2" style={{ backgroundColor: 'var(--tg-theme-bg-color, #ffffff)', color: 'var(--tg-theme-text-color, #000000)' }}>
      <div className="max-w-md mx-auto">
        <h1 className="text-lg font-bold mb-2">Русские шашки</h1>
        <div className="text-sm mb-4">{sideText}{isAiThinking ? ' — думает…' : ''}</div>

        <Board
          board={board}
          selectedField={selectedField}
          highlightMoves={highlightMoves}
          onSquareClick={handleSquareClick}
          size={320}
        />

        <div className="mt-4 grid grid-cols-3 gap-2">
          <button onClick={handleHint} disabled={isAiThinking} className="py-2 border border-gray-300 rounded text-sm font-medium disabled:opacity-50">
            Подсказка
          </button>
          <button onClick={handleSurrender} disabled={isAiThinking} className="py-2 border border-red-300 text-red-700 rounded text-sm font-medium disabled:opacity-50">
            Сдаться
          </button>
          <button onClick={() => navigate('/')} className="py-2 border border-gray-300 rounded text-sm font-medium">
            В меню
          </button>
        </div>

        {showResult && (
          <GameResult
            result={state.status === 'white_wins' ? 'win' : state.status === 'black_wins' ? 'loss' : 'draw'}
            movesCount={state.moveNumber}
            durationSec={Math.floor((performance.now() - startTimeRef.current) / 1000)}
            onPlayAgain={handlePlayAgain}
            onMenu={handleMenu}
          />
        )}
      </div>
    </div>
  );
}
