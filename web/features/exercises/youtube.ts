// Opened only when tapped, so nothing is sent before that.
export const youtube = (title: string) =>
  "https://www.youtube.com/results?search_query=" +
  encodeURIComponent(
    title.trim() + (/exercises?$/i.test(title.trim()) ? "" : " exercise"),
  );
