package ua.kupykhliba.app;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.auth.api.signin.GoogleSignInStatusCodes;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.tasks.Task;
import java.security.MessageDigest;
import java.util.Locale;

@CapacitorPlugin(name = "NativeGoogleAuth")
public class NativeGoogleAuthPlugin extends Plugin {

    @PluginMethod
    @SuppressWarnings("deprecation")
    public void signIn(PluginCall call) {
        String serverClientId = call.getString("serverClientId");
        if (serverClientId == null || serverClientId.trim().isEmpty()) {
            call.reject("Відсутній oAuthClientId для входу через Google.", "MISSING_CLIENT_ID");
            return;
        }

        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Активність Android недоступна.", "NO_ACTIVITY");
            return;
        }

        GoogleSignInOptions gso = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
            .requestIdToken(serverClientId.trim())
            .requestEmail()
            .build();

        GoogleSignInClient client = GoogleSignIn.getClient(activity, gso);
        startActivityForResult(call, client.getSignInIntent(), "handleSignInResult");
    }

    @ActivityCallback
    @SuppressWarnings("deprecation")
    private void handleSignInResult(PluginCall call, ActivityResult result) {
        if (call == null) {
            return;
        }

        Intent data = result != null ? result.getData() : null;
        if (data == null) {
            call.reject("Вхід через Google скасовано.", "12501");
            return;
        }

        Task<GoogleSignInAccount> task = GoogleSignIn.getSignedInAccountFromIntent(data);
        try {
            GoogleSignInAccount account = task.getResult(ApiException.class);
            String idToken = account != null ? account.getIdToken() : null;
            if (idToken == null || idToken.isEmpty()) {
                call.reject(
                    "Не вдалося отримати токен Google для Firebase.",
                    "NO_ID_TOKEN",
                    buildCertInfo()
                );
                return;
            }

            JSObject ret = new JSObject();
            ret.put("idToken", idToken);
            ret.put("email", account.getEmail());
            ret.put("displayName", account.getDisplayName());

            Activity activity = getActivity();
            if (activity != null) {
                GoogleSignInOptions gso = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                    .requestEmail()
                    .build();
                GoogleSignIn.getClient(activity, gso).signOut();
            }

            call.resolve(ret);
        } catch (ApiException e) {
            int statusCode = e.getStatusCode();
            String statusName = GoogleSignInStatusCodes.getStatusCodeString(statusCode);
            JSObject errData = buildCertInfo();
            errData.put("statusCode", statusCode);
            errData.put("statusName", statusName);
            call.reject(
                "Google Sign-In error " + statusCode + " (" + statusName + ")",
                String.valueOf(statusCode),
                errData
            );
        }
    }

    @PluginMethod
    @SuppressWarnings("deprecation")
    public void signOut(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        GoogleSignInOptions gso = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
            .requestEmail()
            .build();
        GoogleSignInClient client = GoogleSignIn.getClient(activity, gso);
        client.signOut().addOnCompleteListener(activity, task -> call.resolve());
    }

    @SuppressWarnings("deprecation")
    private JSObject buildCertInfo() {
        JSObject info = new JSObject();
        try {
            Activity activity = getActivity();
            if (activity == null) {
                return info;
            }
            String packageName = activity.getPackageName();
            info.put("packageName", packageName);

            PackageManager pm = activity.getPackageManager();
            Signature[] signatures = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageInfo pkgInfo = pm.getPackageInfo(
                    packageName,
                    PackageManager.GET_SIGNING_CERTIFICATES
                );
                if (pkgInfo.signingInfo != null) {
                    signatures = pkgInfo.signingInfo.getApkContentsSigners();
                }
            } else {
                PackageInfo pkgInfo = pm.getPackageInfo(packageName, PackageManager.GET_SIGNATURES);
                signatures = pkgInfo.signatures;
            }

            if (signatures != null && signatures.length > 0) {
                byte[] certBytes = signatures[0].toByteArray();
                info.put("sha1", digestHex("SHA-1", certBytes));
                info.put("sha256", digestHex("SHA-256", certBytes));
            }
        } catch (Exception ignored) {
        }
        return info;
    }

    private String digestHex(String algorithm, byte[] bytes) throws Exception {
        MessageDigest md = MessageDigest.getInstance(algorithm);
        byte[] digest = md.digest(bytes);
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < digest.length; i++) {
            if (i > 0) {
                sb.append(':');
            }
            sb.append(String.format(Locale.US, "%02X", digest[i]));
        }
        return sb.toString();
    }
}
