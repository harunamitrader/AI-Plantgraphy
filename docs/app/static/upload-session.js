// A tab owns one working draft. Explicitly saved drafts keep their existing format.
(function () {
  function create({getSnapshot, restore, onStatus}) {
    const drafts = window.AIPlantgraphyDrafts;
    const app = window.AIPlantgraphyApp;
    const key = `ai-plantgraphy-working:${app.getAppRootPath()}`;
    let id = null;
    try { id = sessionStorage.getItem(key); } catch (error) { /* Saving reports the storage limitation. */ }
    let pending = Promise.resolve();

    function enqueue(action) {
      const result = pending.catch(() => {}).then(action);
      pending = result;
      return result;
    }

    function forgetPointer() {
      id = null;
      try { sessionStorage.removeItem(key); } catch (error) { /* Drafts remain in IndexedDB. */ }
    }

    async function load() {
      if (!id) return;
      try {
        const draft = await drafts.getDraft(id);
        if (!draft) {
          forgetPointer();
          return;
        }
        if (app.normalizeApiBaseUrl(draft.apiBaseUrl) !== app.normalizeApiBaseUrl(app.getApiBaseUrl())) {
          forgetPointer();
          onStatus('別の接続先向けの写真は未送信一覧に残しています。', true);
          return;
        }
        await restore(draft);
        onStatus('入力途中の写真とメモを復元しました。', false);
      } catch (error) {
        forgetPointer(); // Never overwrite an unreadable working copy.
        onStatus(`下書きを復元できませんでした: ${error.message}`, true);
        throw error;
      }
    }

    function save() {
      const snapshot = getSnapshot();
      onStatus('端末に保存中…', false);
      return enqueue(async () => {
        try {
          if (!snapshot.images.length && !snapshot.note) {
            if (id) await drafts.deleteDraft(id);
            forgetPointer();
            onStatus('', false);
            return null;
          }
          const draft = await drafts.saveDraft({...snapshot, id: id || undefined});
          id = draft.id;
          try { sessionStorage.setItem(key, id); } catch (error) {
            onStatus('端末に保存しました。復帰時は未送信一覧から確認してください。', false);
            return draft;
          }
          onStatus('端末に自動保存しました。', false);
          return draft;
        } catch (error) {
          onStatus(`自動保存できませんでした。「あとで送信する」で保存を試してください: ${error.message}`, true);
          throw error;
        }
      });
    }

    function clear() {
      return enqueue(async () => {
        if (id) await drafts.deleteDraft(id);
        forgetPointer();
        onStatus('', false);
      });
    }

    async function keepDraft() {
      const draft = await save();
      if (!draft) throw new Error('保存する写真を選んでください。');
      // Leave it in the pending list, but start a new working copy on the next visit.
      forgetPointer();
      return draft;
    }

    function schedule() {
      save().catch(() => {}); // The error is visible next to the form; keep inputs intact.
    }

    return {load, save, clear, keepDraft, schedule};
  }
  window.AIPlantgraphyUploadSession = {create};
})();
