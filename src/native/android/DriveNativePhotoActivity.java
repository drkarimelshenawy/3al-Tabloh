package com.altabloh.app;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.util.AtomicFile;
import android.view.Gravity;
import android.widget.*;
import java.io.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Explicit parked wallpaper workflow. No storage permission, upload, persistent URI or unbounded image decode. */
public final class DriveNativePhotoActivity extends Activity {
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private Bitmap chosen;private ImageView preview;private Button apply,pick;private TextView status;
    private String theme;private boolean wide,ar,closing;
    private int dp(int value){return Math.round(value*getResources().getDisplayMetrics().density);}
    private String t(String a,String b){return ar?a:b;}
    static File photoFile(android.content.Context c,String theme,boolean wide){
        String id=DriveNativeThemeCatalog.get(theme).id;
        return new File(c.getNoBackupFilesDir(),"drive-native-wall-"+id+"-"+(wide?"wide":"tall")+".jpg");
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);theme=getIntent().getStringExtra("theme");wide=getIntent().getBooleanExtra("wide",false);
        if(!DriveNativeThemeCatalog.contains(theme)){finish();return;}
        ar="ar".equals(getResources().getConfiguration().getLocales().get(0).getLanguage());
        LinearLayout root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setPadding(dp(14),dp(12),dp(14),dp(12));root.setBackgroundColor(0xff101b27);
        TextView title=new TextView(this);title.setText(t("صورة الخلفية • للتخصيص أثناء التوقف","Wallpaper • customize while parked"));title.setTextColor(Color.WHITE);title.setTextSize(18);root.addView(title);
        preview=new ImageView(this);preview.setScaleType(ImageView.ScaleType.CENTER_CROP);root.addView(preview,new LinearLayout.LayoutParams(-1,0,1));
        status=new TextView(this);status.setTextColor(0xffc9d8e4);status.setGravity(Gravity.CENTER);status.setText(t("اختار صورة من جهازك. لا تُرفع أو تُشارك.","Choose a device image. It stays on this device."));root.addView(status);
        LinearLayout actions=new LinearLayout(this);
        pick=new Button(this);pick.setText(t("اختيار صورة","Choose photo"));pick.setOnClickListener(v->choose());
        apply=new Button(this);apply.setText(t("حفظ الخلفية","Save wallpaper"));apply.setEnabled(false);apply.setOnClickListener(v->save());
        Button close=new Button(this);close.setText(t("إلغاء","Cancel"));close.setOnClickListener(v->finish());
        for(Button b:new Button[]{pick,apply,close}){b.setMinWidth(0);b.setMinimumWidth(0);actions.addView(b,new LinearLayout.LayoutParams(0,dp(48),1));}
        root.addView(actions);setContentView(root);
        if(state==null)choose();
    }
    private void choose(){
        Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE);
        try{startActivityForResult(intent,71);}catch(RuntimeException e){status.setText(t("اختيار الصور غير متاح","Photo picker unavailable"));}
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request!=71||result!=RESULT_OK||data==null||data.getData()==null)return;
        final Uri uri=data.getData();apply.setEnabled(false);pick.setEnabled(false);
        worker.execute(()->{
            Bitmap decoded=null;
            try{
                BitmapFactory.Options p=new BitmapFactory.Options();p.inJustDecodeBounds=true;
                try(InputStream in=getContentResolver().openInputStream(uri)){BitmapFactory.decodeStream(in,null,p);}
                if(p.outWidth<=0||p.outHeight<=0||(long)p.outWidth*p.outHeight>100_000_000L)throw new IOException("invalid dimensions");
                BitmapFactory.Options read=new BitmapFactory.Options();read.inSampleSize=1;
                while(Math.max(p.outWidth,p.outHeight)/read.inSampleSize>2048)read.inSampleSize*=2;
                try(InputStream in=getContentResolver().openInputStream(uri)){decoded=BitmapFactory.decodeStream(in,null,read);}
                if(decoded==null)throw new IOException("decode failed");
            }catch(Exception unavailable){}
            final Bitmap resultBitmap=decoded;
            runOnUiThread(()->{if(closing){if(resultBitmap!=null)resultBitmap.recycle();return;}pick.setEnabled(true);
                if(resultBitmap==null){status.setText(t("تعذرت قراءة الصورة","Could not read image"));apply.setEnabled(chosen!=null);return;}
                Bitmap old=chosen;chosen=resultBitmap;preview.setImageBitmap(chosen);if(old!=null)old.recycle();
                status.setText(t("معاينة الصورة. احفظها لو مناسبة.","Preview. Save if you like it."));apply.setEnabled(true);
            });
        });
    }
    private void save(){
        if(chosen==null||closing)return;
        apply.setEnabled(false);pick.setEnabled(false);final Bitmap bitmap=chosen;
        worker.execute(()->{
            boolean ok=false;AtomicFile file=new AtomicFile(photoFile(this,theme,wide));FileOutputStream out=null;
            try{
                out=file.startWrite();if(!bitmap.compress(Bitmap.CompressFormat.JPEG,88,out))throw new IOException("encode failed");file.finishWrite(out);out=null;
                SharedPreferences prefs=getSharedPreferences("drive-native-layout-v1",MODE_PRIVATE);
                String key=DriveNativeDesign.styleKey(theme,wide);
                DriveNativeDesign style=DriveNativeDesign.decode(prefs.getString(key,null)).wallpaper("personal");
                ok=prefs.edit().putString(key,style.encode()).commit();
            }catch(Exception failure){if(out!=null)file.failWrite(out);}
            final boolean saved=ok;
            runOnUiThread(()->{if(closing)return;if(saved){setResult(RESULT_OK);finish();}
                else{status.setText(t("تعذر الحفظ","Could not save"));apply.setEnabled(true);pick.setEnabled(true);}
            });
        });
    }
    @Override protected void onDestroy(){closing=true;worker.shutdownNow();super.onDestroy();}
}
