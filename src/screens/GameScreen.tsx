import { useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useGame } from "../hooks/useGame";
import { useGameStore } from "../store/gameStore";
import { useToast } from "../hooks/useToast";
import { useLogger } from "../hooks/useLogger";
import { webApp, getSafeAreaCss } from "../telegram/webApp";
import Board from "../components/Board";
import GameResult from "../components/GameResult";

export default function GameScreen() {
  const {
    state,
    board,
    selectedField,
    highlightMoves,
    isAiThinking,
    durationSec,
    level,
    mode,
    startGame,
    startLocalGame,
    selectField,
    getHint,
    surrender,
    finishGame,
  } = useGame();
  const { show } = useToast();
  const { log, error } = useLogger();
  const navigate = useNavigate();

  const isGameStarted = useGameStore((s) => s.isGameStarted);

  useEffect(() => {
    log('GameScreen: mounted');
    log('GameScreen: initializing Telegram WebApp');
    webApp.init();
    webApp.showBackButton(true, () => navigate("/"));
  }, [navigate, log]);

  // Автозапуск партии при монтировании, если сессия ещё не создана
  // (например, при прямом открытии /game).
  useEffect(() => {
    if (isGameStarted || state.status !== "in_progress" || state.history.length > 0) {
      return;
    }
    log('GameScreen: autostarting new game');
    void startGame(level);
  }, [isGameStarted, startGame, level, state.status, state.history.length, log]);

  // Игра окончена — сохраняем результат (повторное сохранение отсекается в сторе)
  useEffect(() => {
    if (state.status === "in_progress") return;
    const result =
      state.status === "white_wins"
        ? "win"
        : state.status === "black_wins"
          ? "loss"
          : "draw";
    log('GameScreen: game finished', { result, moves: state.moveNumber });
    finishGame(result).catch((err) => {
      error('GameScreen: finish game error', err instanceof Error ? err.stack : String(err));
      show(
        "Не удалось сохранить результат. Данные в офлайн-очереди.",
        "error",
      );
    });
  }, [state.status, state.moveNumber, finishGame, show, log, error]);

  const handleSquareClick = useCallback(
    (field: number) => {
      log('GameScreen: square clicked', { field });
      selectField(field);
    },
    [selectField, log],
  );

  const handleHint = useCallback(() => {
    log('GameScreen: hint requested');
    const hint = getHint();
    if (hint) {
      selectField(hint.from);
    }
  }, [getHint, selectField, log]);

  const handleSurrender = useCallback(async () => {
    try {
      log('GameScreen: surrender initiated');
      await surrender();
      log('GameScreen: surrender succeeded');
    } catch (err) {
      error('GameScreen: surrender error', err instanceof Error ? err.stack : String(err));
      show("Не удалось сдаться. Попробуйте ещё раз.", "error");
    }
  }, [surrender, show, log, error]);

  const handlePlayAgain = useCallback(async () => {
    try {
      log('GameScreen: play again initiated');
      if (mode === 'hotseat') {
        await startLocalGame();
      } else {
        await startGame(level);
      }
      log('GameScreen: new game started');
    } catch (err) {
      error('GameScreen: start game error', err instanceof Error ? err.stack : String(err));
      show("Не удалось начать новую игру.", "error");
    }
  }, [mode, startGame, startLocalGame, level, show, log, error]);

  const handleMenu = useCallback(() => {
    log('GameScreen: navigate to menu');
    navigate("/");
  }, [navigate, log]);

  const sideText =
    mode === 'hotseat'
      ? state.sideToMove === 'white'
        ? 'Ход белых (игрок 1)'
        : 'Ход чёрных (игрок 2)'
      : state.sideToMove === "white"
        ? "Ваш ход (белые)"
        : "Ход компьютера (чёрные)";

  const showResult = state.status !== "in_progress";

  return (
    <div
      className="min-h-screen p-4 sm:p-6"
      style={{
        backgroundColor: "var(--tg-theme-bg-color, #ffffff)",
        color: "var(--tg-theme-text-color, #000000)",
        padding: getSafeAreaCss(),
      }}
    >
      <div className="w-full max-w-md sm:max-w-lg lg:max-w-xl mx-auto">
        <h1 className="text-lg font-bold mb-2">
          {mode === 'hotseat' ? 'Русские шашки — игра вдвоём' : 'Русские шашки'}
        </h1>
        <div className="text-sm mb-4">
          {sideText}
          {isAiThinking ? " — думает…" : ""}
        </div>

        <Board
          board={board}
          selectedField={selectedField}
          highlightMoves={highlightMoves}
          onSquareClick={handleSquareClick}
        />

        {mode === 'ai' ? (
          <div className="mt-4 grid grid-cols-3 gap-2">
            <button
              onClick={handleHint}
              disabled={isAiThinking}
              className="py-2 border border-gray-300 rounded text-sm font-medium disabled:opacity-50"
            >
              Подсказка
            </button>
            <button
              onClick={handleSurrender}
              disabled={isAiThinking}
              className="py-2 border border-red-300 text-red-700 rounded text-sm font-medium disabled:opacity-50"
            >
              Сдаться
            </button>
            <button
              onClick={handleMenu}
              className="py-2 border border-gray-300 rounded text-sm font-medium"
            >
              В меню
            </button>
          </div>
        ) : (
          <div className="mt-4">
            <button
              onClick={handleMenu}
              className="w-full py-2 border border-gray-300 rounded text-sm font-medium"
            >
              В меню
            </button>
          </div>
        )}

        {showResult && (
          <GameResult
            result={
              state.status === "white_wins"
                ? "win"
                : state.status === "black_wins"
                  ? "loss"
                  : "draw"
            }
            movesCount={state.moveNumber}
            durationSec={durationSec}
            onPlayAgain={handlePlayAgain}
            onMenu={handleMenu}
            mode={mode}
          />
        )}
      </div>
    </div>
  );
}
