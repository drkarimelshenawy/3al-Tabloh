package com.altabloh.app;

import android.accounts.Account;
import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import androidx.activity.ComponentActivity;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.Scope;
import java.util.Arrays;
import java.util.List;

/** Non-exported authorization activity; no token persistence. */
public final class TablohGoogleAuthorizationActivity extends ComponentActivity {
    private static final String DRIVE="https://www.googleapis.com/auth/drive.file";
    private final ActivityResultLauncher<IntentSenderRequest> consent=registerForActivityResult(
        new ActivityResultContracts.StartIntentSenderForResult(),result->{
            try{
                if(result.getResultCode()!=Activity.RESULT_OK||result.getData()==null)throw new IllegalStateException();
                finishGrant(Identity.getAuthorizationClient(this).getAuthorizationResultFromIntent(result.getData()));
            }catch(Exception e){cancel();}
        });
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        if(saved!=null){if(!saved.getBoolean("waitingForConsent"))cancel();return;}
        String email=getIntent().getStringExtra("account");
        if(email==null||email.length()>254||!email.contains("@")){cancel();return;}
        try{
            AuthorizationRequest request=AuthorizationRequest.builder()
                .setAccount(new Account(email,"com.google"))
                .setRequestedScopes(Arrays.asList(new Scope(DRIVE),new Scope("openid"),new Scope("https://www.googleapis.com/auth/userinfo.email")))
                .setOptOutIncludingGrantedScopes(true).build();
            Identity.getAuthorizationClient(this).authorize(request).addOnSuccessListener(this,result->{
                try{
                    if(result.hasResolution()){
                        if(result.getPendingIntent()==null)throw new IllegalStateException();
                        waitingForConsent=true;
                        consent.launch(new IntentSenderRequest.Builder(result.getPendingIntent().getIntentSender()).build());
                    }else finishGrant(result);
                }catch(Exception e){cancel();}
            }).addOnFailureListener(this,error->cancel());
        }catch(Exception e){cancel();}
    }
    private boolean waitingForConsent=false;
    @Override protected void onSaveInstanceState(Bundle state){state.putBoolean("waitingForConsent",waitingForConsent);super.onSaveInstanceState(state);}
    private void finishGrant(AuthorizationResult result){
        String token=result.getAccessToken();List<String> scopes=result.getGrantedScopes();
        if(token==null||token.isEmpty()||token.length()>16384||scopes==null||!scopes.contains(DRIVE)){cancel();return;}
        Intent data=new Intent();data.putExtra("token",token);data.putExtra("scope",String.join(" ",scopes));setResult(Activity.RESULT_OK,data);finish();
    }
    private void cancel(){setResult(Activity.RESULT_CANCELED);finish();}
}
