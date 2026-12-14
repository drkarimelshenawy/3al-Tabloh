package com.altabloh.app;
import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.text.ParsePosition;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

public final class TablohChatUploadWorker extends Worker {
 static final Object LOCK=new Object();
 static final String WORK="tabloh-chat-upload-v1",ALIAS="tabloh-chat-upload-key-v1";
 static final long MAX_AGE=24L*60*60*1000;
 public TablohChatUploadWorker(@NonNull Context context,@NonNull WorkerParameters parameters){super(context,parameters);}
 static SharedPreferences prefs(Context c){return c.getSharedPreferences(WORK,Context.MODE_PRIVATE);}
 static long captured(String text){
  if(text==null||!text.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\\.[0-9]{3}Z"))return -1;
  SimpleDateFormat f=new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",Locale.US);f.setTimeZone(TimeZone.getTimeZone("UTC"));f.setLenient(false);
  ParsePosition pos=new ParsePosition(0);Date d=f.parse(text,pos);return d!=null&&pos.getIndex()==text.length()?d.getTime():-1;
 }
 static boolean fresh(long at,long now){return at>0&&at<=now+30000&&now-at<MAX_AGE;}
 static String approvedOrigin(Context c)throws Exception{
  try(InputStream in=c.getAssets().open("public/index.html");ByteArrayOutputStream out=new ByteArrayOutputStream()){
   byte[] buf=new byte[4096];int n;while((n=in.read(buf))!=-1){if(out.size()+n>262144)throw new IllegalArgumentException("index-size");out.write(buf,0,n);}
   Matcher m=Pattern.compile("<meta name=\"tabloh-chat-origin\" content=\"(https://[A-Za-z0-9.-]+(?::[0-9]+)?)\">").matcher(out.toString("UTF-8"));
   if(!m.find())throw new IllegalStateException("no-approved-origin");
   String origin=m.group(1);URL url=new URL(origin);if("localhost".equalsIgnoreCase(url.getHost())||url.getHost().isEmpty()||m.find())throw new IllegalArgumentException("origin");return origin;
  }
 }
 static SecretKey key()throws Exception{
  KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
  if(ks.containsAlias(ALIAS))return (SecretKey)ks.getKey(ALIAS,null);
  KeyGenerator gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
  gen.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
  return gen.generateKey();
 }
 static String seal(JSONObject value)throws Exception{
  Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key());return Base64.encodeToString(c.getIV(),Base64.NO_WRAP)+":"+Base64.encodeToString(c.doFinal(value.toString().getBytes(StandardCharsets.UTF_8)),Base64.NO_WRAP);
 }
 static JSONObject unseal(String data)throws Exception{
  String[] parts=data.split(":",-1);if(parts.length!=2)throw new IllegalArgumentException("sealed-data");
  Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Base64.decode(parts[0],Base64.NO_WRAP)));
  return new JSONObject(new String(c.doFinal(Base64.decode(parts[1],Base64.NO_WRAP)),StandardCharsets.UTF_8));
 }
 static void validate(Context c,JSONObject data)throws Exception{
  String origin=data.getString("origin"),token=data.getString("token");JSONObject projection=data.getJSONObject("projection");
  if(!origin.equals(approvedOrigin(c))||!token.matches("[A-Za-z0-9_-]{43}")||!projection.getString("autoId").matches("[A-Za-z0-9_-]{32}")||!fresh(captured(projection.getString("capturedAt")),System.currentTimeMillis())||projection.toString().getBytes(StandardCharsets.UTF_8).length>24000)throw new IllegalArgumentException("invalid-upload");
 }
 static void finish(Context c,String generation){
  synchronized(LOCK){if(generation.equals(prefs(c).getString("generation","")))prefs(c).edit().clear().commit();}
 }
 @NonNull @Override public Result doWork(){
  Context c=getApplicationContext();String generation;JSONObject data;
  synchronized(LOCK){
   generation=prefs(c).getString("generation","");String sealed=prefs(c).getString("sealed","");
   if(generation.isEmpty()||sealed.isEmpty())return Result.success();
   try{data=unseal(sealed);validate(c,data);}catch(Exception e){finish(c,generation);return Result.success();}
  }
  HttpsURLConnection connection=null;
  try{
   if(isStopped())return Result.success();
   connection=(HttpsURLConnection)new URL(data.getString("origin")+"/tabloh-chat-api/sync").openConnection();
   connection.setInstanceFollowRedirects(false);connection.setConnectTimeout(8000);connection.setReadTimeout(10000);connection.setRequestMethod("POST");connection.setDoOutput(true);
   connection.setRequestProperty("Origin","https://localhost");connection.setRequestProperty("Authorization","Bearer "+data.getString("token"));connection.setRequestProperty("Content-Type","application/json");
   byte[] bytes=data.getJSONObject("projection").toString().getBytes(StandardCharsets.UTF_8);connection.setFixedLengthStreamingMode(bytes.length);
   try(OutputStream out=connection.getOutputStream()){out.write(bytes);}
   int status=connection.getResponseCode();
   if(status>=200&&status<300){
    String contentType=connection.getContentType();
    if(contentType==null||!contentType.toLowerCase(Locale.ROOT).contains("application/json"))throw new IllegalStateException("not-chat-response");
    try(InputStream in=connection.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
     byte[] buf=new byte[1024];int n;while((n=in.read(buf))!=-1){if(out.size()+n>4096)throw new IllegalStateException("response-size");out.write(buf,0,n);}
     JSONObject response=new JSONObject(out.toString("UTF-8"));
     if(captured(response.optString("syncedAt",""))<0)throw new IllegalStateException("not-confirmed");
    }
    finish(c,generation);return Result.success();
   }
   if(status==429||status>=500){if(getRunAttemptCount()<8)return Result.retry();} 
   finish(c,generation);return Result.success();
  }catch(Exception e){if(getRunAttemptCount()<8)return Result.retry();finish(c,generation);return Result.success();}
  finally{if(connection!=null)connection.disconnect();}
 }
}
