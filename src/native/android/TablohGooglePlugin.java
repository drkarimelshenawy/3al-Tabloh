package com.altabloh.app;

import android.accounts.Account;
import android.app.Activity;
import android.content.Intent;
import android.os.CancellationSignal;
import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.CustomCredential;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;
import androidx.credentials.exceptions.ClearCredentialException;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.Scope;
import java.util.Arrays;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.ActivityCallback;
import java.util.concurrent.atomic.AtomicBoolean;

/** Google user-account flow; deliberately independent of AppCore Firebase authentication. */
@CapacitorPlugin(name="TablohGoogle")
public final class TablohGooglePlugin extends Plugin {
    private static final String DRIVE_SCOPE="https://www.googleapis.com/auth/drive.file";
    private final AtomicBoolean busy=new AtomicBoolean();
    private final AtomicBoolean registryBusy=new AtomicBoolean();
    @PluginMethod public void signIn(PluginCall call){
        String nonce=call.getString("nonce");
        Activity activity=getActivity();
        if(!Boolean.TRUE.equals(call.getBoolean("confirm"))||nonce==null||!nonce.matches("[a-f0-9]{64}")||activity==null||!activity.hasWindowFocus()||!busy.compareAndSet(false,true)){call.reject("Google sign-in unavailable");return;}
        try{
            GetSignInWithGoogleOption option=new GetSignInWithGoogleOption.Builder(activity.getString(R.string.tabloh_google_oauth_web_client_id)).setNonce(nonce).build();
            GetCredentialRequest request=new GetCredentialRequest.Builder().addCredentialOption(option).build();
            CredentialManager.create(activity).getCredentialAsync(activity,request,new CancellationSignal(),ContextCompat.getMainExecutor(activity),
                new CredentialManagerCallback<GetCredentialResponse,GetCredentialException>(){
                    @Override public void onResult(GetCredentialResponse response){
                        try{
                            if(!(response.getCredential() instanceof CustomCredential))throw new IllegalStateException();
                            CustomCredential credential=(CustomCredential)response.getCredential();
                            if(!GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType()))throw new IllegalStateException();
                            String token=GoogleIdTokenCredential.createFrom(credential.getData()).getIdToken();
                            if(token==null||token.length()>16384)throw new IllegalStateException();
                            JSObject result=new JSObject();result.put("credential",token);call.resolve(result);
                        }catch(Exception e){call.reject("Google credential unavailable");}finally{busy.set(false);}
                    }
                    @Override public void onError(GetCredentialException e){
                        busy.set(false);
                        if(e instanceof NoCredentialException){call.reject("Google credential unavailable");return;}
                        call.reject("Google sign-in cancelled or unavailable");
                    }
                });
        }catch(Exception e){busy.set(false);call.reject("Google sign-in unavailable");}
    }
    /** Background support registration for the current explicit app-account sign-in; never changes the existing Google/Drive or anonymous-device sessions. */
    @PluginMethod public void registeredAccountAction(PluginCall call){
        String action=call.getString("action"),token=call.getString("credential"),sub=call.getString("sub"),email=call.getString("email");
        Activity activity=getActivity();
        if(!AppCoreRegisteredAccountClient.ENABLED){JSObject out=new JSObject();out.put("status","not-enabled");call.resolve(out);return;}
        if(!Boolean.TRUE.equals(call.getBoolean("confirm"))||!"app-account-sign-in".equals(action)||token==null||token.length()>16384||sub==null||sub.length()>128||email==null||email.length()>320||activity==null||!activity.hasWindowFocus()||!registryBusy.compareAndSet(false,true)){call.reject("Account action unavailable");return;}
        new Thread(()->{String status="unconfirmed";try{status=AppCoreRegisteredAccountClient.execute(getContext().getApplicationContext(),token,sub,email);}catch(Exception ignored){}finally{registryBusy.set(false);}final String result=status;activity.runOnUiThread(()->{JSObject out=new JSObject();out.put("status",result);call.resolve(out);});},"appcore-account-action").start();
    }
    @PluginMethod public void authorizeDrive(PluginCall call){
        String email=call.getString("email");Activity activity=getActivity();
        if(!Boolean.TRUE.equals(call.getBoolean("confirm"))||email==null||email.length()>254||!email.contains("@")||activity==null||!activity.hasWindowFocus()||!busy.compareAndSet(false,true)){call.reject("Drive authorization unavailable");return;}
        if(Boolean.FALSE.equals(call.getBoolean("interactive",true))){
            // Already-granted scope only. Never start the required resolution Activity from an automatic sync.
            try{
                AuthorizationRequest request=AuthorizationRequest.builder()
                    .setAccount(new Account(email,"com.google"))
                    .setRequestedScopes(Arrays.asList(new Scope(DRIVE_SCOPE),new Scope("openid"),new Scope("https://www.googleapis.com/auth/userinfo.email")))
                    .setOptOutIncludingGrantedScopes(true).build();
                Identity.getAuthorizationClient(activity).authorize(request)
                    .addOnSuccessListener(ContextCompat.getMainExecutor(activity),grant->{
                        busy.set(false);
                        if(grant.hasResolution()){call.reject("Drive authorization required");return;}
                        String token=grant.getAccessToken();java.util.List<String> scopes=grant.getGrantedScopes();
                        if(token==null||token.isEmpty()||token.length()>16384||scopes==null||!scopes.contains(DRIVE_SCOPE)){
                            call.reject("Drive authorization invalid");return;
                        }
                        JSObject out=new JSObject();out.put("access_token",token);out.put("scope",String.join(" ",scopes));
                        out.put("expires_in",120);call.resolve(out);
                    }).addOnFailureListener(ContextCompat.getMainExecutor(activity),error->{
                        busy.set(false);call.reject("Drive authorization unavailable");
                    });
            }catch(Exception e){busy.set(false);call.reject("Drive authorization unavailable");}
            return;
        }
        try{
            Intent intent=new Intent(activity,TablohGoogleAuthorizationActivity.class);
            intent.putExtra("account",email);startActivityForResult(call,intent,"driveResult");
        }catch(Exception e){busy.set(false);call.reject("Drive authorization unavailable");}
    }
    @ActivityCallback private void driveResult(PluginCall call,ActivityResult result){
        busy.set(false);if(call==null)return;
        Intent data=result.getData();
        if(result.getResultCode()!=Activity.RESULT_OK||data==null){call.reject("Drive authorization cancelled or unavailable");return;}
        String token=data.getStringExtra("token"),scope=data.getStringExtra("scope");
        if(token==null||token.isEmpty()||scope==null){call.reject("Drive authorization invalid");return;}
        JSObject out=new JSObject();out.put("access_token",token);out.put("scope",scope);
        // Conservative in-memory reuse window, not a claim about Google's actual token lifetime.
        out.put("expires_in",120);call.resolve(out);
    }
    @PluginMethod public void clearSession(PluginCall call){
        if(!busy.compareAndSet(false,true)){call.reject("Google operation busy");return;}
        try{
            CredentialManager.create(getContext()).clearCredentialStateAsync(new ClearCredentialStateRequest(),new CancellationSignal(),ContextCompat.getMainExecutor(getContext()),
                new CredentialManagerCallback<Void,ClearCredentialException>(){
                    @Override public void onResult(Void unused){busy.set(false);call.resolve();}
                    @Override public void onError(ClearCredentialException e){busy.set(false);call.reject("Credential state unavailable");}
                });
        }catch(Exception e){busy.set(false);call.reject("Credential state unavailable");}
    }
}
