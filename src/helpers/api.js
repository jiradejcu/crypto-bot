import fetch from 'isomorphic-unfetch';

function createHeader(customHeader) {
  const defaultHeader = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  const headers = {
    ...defaultHeader,
    ...customHeader,
  };

  return headers;
}

async function handleError(response) {
  let errorMessage = '';
  let json;
  try {
    json = await response.json();
    // eslint-disable-next-line prefer-destructuring
    errorMessage = json.errorMessage;
  } catch (error) {
    // api does not return error object use default statusText
    errorMessage = `
      Cannot parse response.body as json, statusText is ${response.statusText}`;
  }
  if (!response.ok) {
    const error = new Error(errorMessage);
    if (json) {
      error.code = json.code;
    }
    error.code = error.code || response.status;
    error.response = response;
    throw error;
  }
  return json;
}

const fetchOption = {
  mode: 'cors',
  credentials: 'include',
};

export async function get(url) {
  try {
    const response = await fetch(url, {
      method: 'GET',
    });
    return response.text();
  } catch (err) {
    console.error(err);
  }
  return '';
}

export async function postJson(url, jsonBody, customHeader = {}) {
  const response = await fetch(url, {
    method: 'POST',
    headers: createHeader(customHeader),
    ...fetchOption,
    body: JSON.stringify(jsonBody),
  });
  const json = await handleError(response);
  return json;
}
export function jsonBodyToFormBody(jsonBody) {
  const formBody = new URLSearchParams();
  Object.entries(jsonBody).forEach(([key, value]) => {
    formBody.set(key, value);
  });
  return formBody;
}
export async function postForm(url, jsonBody, customHeader) {
  const response = await fetch(url, {
    method: 'POST',
    headers: createHeader({
      'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      ...customHeader,
    }),
    ...fetchOption,
    body: jsonBodyToFormBody(jsonBody),
  });
  const json = await handleError(response);
  return json;
}

export async function getJson(url, customHeader = {}) {
  const response = await fetch(url, {
    method: 'GET',
    headers: createHeader(customHeader),
    ...fetchOption,
  });
  const json = await handleError(response);
  return json;
}

export async function patchJson(url, jsonBody, customHeader = {}) {
  const response = await fetch(url, {
    method: 'PATCH',
    headers: createHeader(customHeader),
    ...fetchOption,
    body: JSON.stringify(jsonBody),
  });
  const json = await handleError(response);
  return json;
}

export async function deleteJson(url, jsonBody, customHeader = {}) {
  const response = await fetch(url, {
    method: 'DELETE',
    headers: createHeader(customHeader),
    ...fetchOption,
    body: JSON.stringify(jsonBody),
  });
  const json = await handleError(response);
  return json;
}
