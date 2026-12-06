import { useCallback } from 'react';
import { logger } from '../utils/logger';

export function useLogger() {
  const log = useCallback((message: unknown, ...optionalParams: unknown[]) => {
    logger.log(message, ...optionalParams);
  }, []);

  const info = useCallback((message: unknown, ...optionalParams: unknown[]) => {
    logger.info(message, ...optionalParams);
  }, []);

  const warn = useCallback((message: unknown, ...optionalParams: unknown[]) => {
    logger.warn(message, ...optionalParams);
  }, []);

  const error = useCallback((message: unknown, ...optionalParams: unknown[]) => {
    logger.error(message, ...optionalParams);
  }, []);

  return { log, info, warn, error };
}
