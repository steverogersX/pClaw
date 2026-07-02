export interface ApiError {
  message: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error?: ApiError;
}

export function ok<T>(data: T): ApiResponse<T> {
  return { success: true, data };
}

export function fail(message: string): ApiResponse<null> {
  return { success: false, data: null, error: { message } };
}
