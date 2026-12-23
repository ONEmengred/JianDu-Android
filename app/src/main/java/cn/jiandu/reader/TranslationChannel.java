package cn.jiandu.reader;

import android.net.Uri;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebView;

import com.google.mlkit.common.model.DownloadConditions;
import com.google.mlkit.common.model.RemoteModelManager;
import com.google.mlkit.nl.translate.TranslateLanguage;
import com.google.mlkit.nl.translate.TranslateRemoteModel;
import com.google.mlkit.nl.translate.Translation;
import com.google.mlkit.nl.translate.Translator;
import com.google.mlkit.nl.translate.TranslatorOptions;

import org.json.JSONException;
import org.json.JSONObject;

/** An origin-scoped channel to a single English-Chinese translator. All callbacks run on the UI thread. */
final class TranslationChannel implements AutoCloseable {
    private final WebMessagePort port;
    private Translator translator;
    private boolean ready, closed;

    TranslationChannel(WebView web, Uri origin) {
        WebMessagePort[] pair = web.createWebMessageChannel();
        port = pair[0];
        port.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
            @Override public void onMessage(WebMessagePort channel, WebMessage message) {
                if (closed) return;
                try {
                    JSONObject request = new JSONObject(message.getData());
                    int id = request.getInt("id");
                    String text = request.getString("text");
                    if (text.isEmpty() || text.length() > 800) { reply(id, null, "invalid"); return; }
                    translate(id, text, request.optBoolean("download"));
                } catch (JSONException ignored) { /* Ignore malformed messages. */ }
            }
        });
        web.postWebMessage(new WebMessage("jiandu-translation", new WebMessagePort[]{pair[1]}), origin);
    }

    private void translate(int id, String text, boolean download) {
        if (translator == null) {
            translator = Translation.getClient(new TranslatorOptions.Builder()
                    .setSourceLanguage(TranslateLanguage.ENGLISH)
                    .setTargetLanguage(TranslateLanguage.CHINESE).build());
        }
        if (ready) { run(id, text); return; }
        if (download) {
            // The model is large; download it only on an unmetered connection unless the user
            // explicitly started it from the Wi-Fi consent prompt.
            translator.downloadModelIfNeeded(new DownloadConditions.Builder().requireWifi().build())
                    .addOnSuccessListener(unused -> run(id, text))
                    .addOnFailureListener(error -> reply(id, null, "download"));
        } else {
            TranslateRemoteModel model = new TranslateRemoteModel.Builder(TranslateLanguage.CHINESE).build();
            RemoteModelManager.getInstance().isModelDownloaded(model)
                    .addOnSuccessListener(installed -> {
                        if (installed) run(id, text); else reply(id, null, "model");
                    }).addOnFailureListener(error -> reply(id, null, "model"));
        }
    }

    private void run(int id, String text) {
        if (closed) return;
        ready = true;
        translator.translate(text).addOnSuccessListener(result -> reply(id, result, null))
                .addOnFailureListener(error -> { ready = false; reply(id, null, "failed"); });
    }

    private void reply(int id, String text, String error) {
        if (closed) return;
        try {
            JSONObject response = new JSONObject().put("id", id).put("text", text).put("error", error);
            port.postMessage(new WebMessage(response.toString()));
        } catch (JSONException | IllegalStateException ignored) { /* The page may have closed. */ }
    }

    @Override public void close() {
        closed = true;
        port.close();
        if (translator != null) translator.close();
    }
}
