interface ErrorLike {
  message?: string;
  code?: string | number;
  statusCode?: number;
}

function toErrorLike(error: unknown): ErrorLike {
  if (typeof error === "object" && error !== null) {
    return error as ErrorLike;
  }

  return {};
}

function isYoutubeAccessBlocked(message: string, code?: string | number) {
  const lowerMessage = message.toLowerCase();
  return (
    code === 403 ||
    code === 429 ||
    lowerMessage.includes("status code: 403") ||
    lowerMessage.includes("status code: 429") ||
    lowerMessage.includes("sign in to confirm you're not a bot")
  );
}

export function toApiError(
  error: unknown,
  fallbackMessage: string
): { status: number; message: string; debugMessage: string } {
  const err = toErrorLike(error);
  const debugMessage = err.message ?? String(error ?? "unknown error");
  const code = err.statusCode ?? err.code;

  if (isYoutubeAccessBlocked(debugMessage, code)) {
    return {
      status: 502,
      message:
        "Akses ke YouTube ditolak dari server saat ini (403/429). Coba lagi, atau gunakan server backend non-serverless.",
      debugMessage
    };
  }

  if (code === "ETIMEDOUT" || debugMessage.toLowerCase().includes("timed out")) {
    return {
      status: 504,
      message: "Permintaan ke YouTube timeout. Coba lagi beberapa saat.",
      debugMessage
    };
  }

  return {
    status: 500,
    message: fallbackMessage,
    debugMessage
  };
}
