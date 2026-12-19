export class ApiError extends Error {
  constructor(message, code, status, details) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export async function api(path, { method = "GET", body } = {}) {
  let response;

  try {
    response = await fetch("/api/v1" + path, {
      method,
      headers: {
        "X-Masar-Request": "1",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      "Connection failed. Check the server and try again.",
      "NETWORK_ERROR",
      0,
    );
  }

  if (response.status === 204) return null;

  let data;

  try {
    data = await response.json();
  } catch {
    throw new ApiError(
      "Invalid response from server",
      "INVALID_RESPONSE",
      response.status,
    );
  }

  if (!response.ok || !data.success) {
    throw new ApiError(
      data.error?.message || "Request failed",
      data.error?.code,
      response.status,
      data.error?.details,
    );
  }

  return data.data;
}

export const request = (path, method, body) => api(path, { method, body });

export const pct = (n) => (n === null ? "—" : (Number(n) || 0) + "%");

export const labels = {
  NOT_STARTED: "Not started",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  ON_HOLD: "On hold",
};

export const colors = {
  NOT_STARTED: "#89939f",
  IN_PROGRESS: "#6298e8",
  COMPLETED: "#35b68d",
  ON_HOLD: "#e1b35e",
};
