export default defineNuxtPlugin(() => {
  const showMessage = ({ content }: { content: string; color?: string }) => {
    if (!import.meta.client) return;
    window.alert(content);
  };

  return {
    provide: {
      notifier: {
        showMessage,
      },
    },
  };
});
