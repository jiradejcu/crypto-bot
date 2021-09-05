import { postForm } from '../helpers/api';

// eslint-disable-next-line import/prefer-default-export
export async function notify({ message }) {
  const accessToken = process.env.LINE_NOTIFY_TOKEN;
  await postForm(
    'https://notify-api.line.me/api/notify',
    { message },
    { Authorization: `Bearer ${accessToken}` },
  );
}
