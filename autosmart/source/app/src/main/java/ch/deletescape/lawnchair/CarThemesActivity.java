package ch.deletescape.lawnchair;

import android.app.Activity;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.Spinner;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.AdapterView;

public final class CarThemesActivity extends Activity {
    private static final int PALE=0xffeef7ff,SUBTLE=0xffa6bdd0,BG=0xff080f1a;
    private Switch status;
    private Spinner side;
    private SeekBar gutter;
    private TextView width;
    private ThemePreview preview;
    private String selectedTheme;
    private Spinner pulsePalette;
    private int selectedPulsePalette;
    private TextView currentThemeLabel;

    @Override protected void onCreate(Bundle state){
        super.onCreate(state);
        setTitle(R.string.car_themes);
        ScrollView scroll=new ScrollView(this);scroll.setFillViewport(true);scroll.setBackgroundColor(BG);
        LinearLayout content=new LinearLayout(this);content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(dp(20),dp(14),dp(20),dp(16));scroll.addView(content);
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            scroll.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets safe=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
                v.setPadding(safe.left,safe.top,safe.right,safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }else scroll.setFitsSystemWindows(true);
        setContentView(scroll);
        content.addView(label(R.string.car_themes,25,PALE));
        String activeTheme=CarEditionLayout.activeTheme(this);
        selectedTheme=state==null?activeTheme:state.getString("selectedTheme",activeTheme);
        selectedPulsePalette=state==null?CarEditionLayout.pulsePalette(this):CarPulsePalette.index(state.getInt("pulsePalette"));
        currentThemeLabel=label(CarEditionLayout.themeLabel(activeTheme),20,PALE);
        content.addView(currentThemeLabel);
        content.addView(label(R.string.car_theme_active,14,SUBTLE));
        LinearLayout row=null;
        for(int i=0;i<CarEditionLayout.THEMES.length;i++){
            final String option=CarEditionLayout.THEMES[i];
            if(i%2==0){row=new LinearLayout(this);content.addView(row);}
            row.addView(button(CarEditionLayout.themeLabel(option),()->selectPreview(option)),weight());
        }
        String[] pulseColors={getString(R.string.car_pulse_graphite),getString(R.string.car_pulse_frost),getString(R.string.car_pulse_petrol)};
        pulsePalette=new Spinner(this);
        ArrayAdapter<String> colorsAdapter=new ArrayAdapter<>(this,android.R.layout.simple_spinner_item,pulseColors);
        colorsAdapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        pulsePalette.setAdapter(colorsAdapter);
        pulsePalette.setContentDescription(getString(R.string.car_pulse_colors));
        pulsePalette.setSelection(selectedPulsePalette);
        pulsePalette.setVisibility(CarEditionLayout.PULSE.equals(selectedTheme)?View.VISIBLE:View.GONE);
        pulsePalette.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener(){
            public void onItemSelected(AdapterView<?> a,View v,int p,long id){
                selectedPulsePalette=CarPulsePalette.index(p);
                if(preview!=null)preview.setPulsePalette(selectedPulsePalette);
            }
            public void onNothingSelected(AdapterView<?> a){}
        });
        content.addView(pulsePalette,new LinearLayout.LayoutParams(-1,dp(49)));
        LinearLayout modes=new LinearLayout(this);
        modes.addView(button(R.string.car_theme_preview_portrait,()->preview.setLandscape(false)),weight());
        modes.addView(button(R.string.car_theme_preview_landscape,()->preview.setLandscape(true)),weight());
        content.addView(modes);
        preview=new ThemePreview(this);
        preview.setTheme(selectedTheme);
        preview.setPulsePalette(selectedPulsePalette);
        content.addView(preview,new LinearLayout.LayoutParams(-1,dp(230)));
        content.addView(label(R.string.car_theme_preview_hint,13,SUBTLE));

        status=new Switch(this);status.setText(R.string.car_theme_show_status);
        status.setTextColor(PALE);status.setMinHeight(dp(49));
        status.setChecked(state==null?CarThemeDisplaySettings.showStatus(this):state.getBoolean("status"));
        content.addView(status);
        content.addView(label(R.string.car_theme_status_hint,14,SUBTLE));
        content.addView(label(R.string.car_theme_camera,17,PALE));
        side=new Spinner(this);
        String[] modesText={getString(R.string.car_theme_camera_auto),getString(R.string.car_theme_camera_right),
                getString(R.string.car_theme_camera_left),getString(R.string.car_theme_camera_off)};
        ArrayAdapter<String> adapter=new ArrayAdapter<>(this,android.R.layout.simple_spinner_item,modesText);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);side.setAdapter(adapter);
        side.setSelection(state==null?CarThemeDisplaySettings.sideMode(this):state.getInt("side"));
        content.addView(side,new LinearLayout.LayoutParams(-1,dp(49)));
        content.addView(label(R.string.car_theme_camera_hint,14,SUBTLE));
        width=label(R.string.car_theme_width,15,PALE);content.addView(width);
        gutter=new SeekBar(this);gutter.setMax(CarDisplayPolicy.MAX_MANUAL_DP-CarDisplayPolicy.MIN_MANUAL_DP);
        int manual=state==null?CarThemeDisplaySettings.manualDp(this):state.getInt("dp");
        gutter.setProgress(manual-CarDisplayPolicy.MIN_MANUAL_DP);
        content.addView(gutter,new LinearLayout.LayoutParams(-1,dp(48)));
        side.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener(){
            public void onItemSelected(AdapterView<?> a,View v,int p,long id){updateWidth();}
            public void onNothingSelected(AdapterView<?> a){}
        });
        gutter.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
            public void onProgressChanged(SeekBar bar,int p,boolean fromUser){updateWidth();}
            public void onStartTrackingTouch(SeekBar bar){}
            public void onStopTrackingTouch(SeekBar bar){}
        });
        updateWidth();
        if(state!=null)preview.setLandscape(state.getBoolean("landscape"));
        LinearLayout actions=new LinearLayout(this);
        actions.addView(button(android.R.string.cancel,this::finish),weight());
        actions.addView(button(R.string.car_theme_save,()->{
            if(!CarEditionLayout.requestTheme(this,selectedTheme,selectedPulsePalette)){
                android.widget.Toast.makeText(this,R.string.car_theme_raml_failed,android.widget.Toast.LENGTH_SHORT).show();
                return;
            }
            CarThemeDisplaySettings.save(this,status.isChecked(),side.getSelectedItemPosition(),manualDp());
            finish();
        }),weight());
        content.addView(actions);
    }

    private void selectPreview(String theme) {
        selectedTheme=theme;
        preview.setTheme(theme);
        pulsePalette.setVisibility(CarEditionLayout.PULSE.equals(theme)?View.VISIBLE:View.GONE);
    }

    private void updateWidth() {
        int mode=side.getSelectedItemPosition();boolean manual=mode==CarDisplayPolicy.RIGHT||mode==CarDisplayPolicy.LEFT;
        width.setVisibility(manual?View.VISIBLE:View.GONE);gutter.setVisibility(manual?View.VISIBLE:View.GONE);
        width.setText(getString(R.string.car_theme_width,manualDp()));
        preview.setSidePreview(mode,manualDp(),status.isChecked());
        status.setOnCheckedChangeListener((view,checked)->preview.setSidePreview(side.getSelectedItemPosition(),manualDp(),checked));
    }

    private int manualDp(){return gutter.getProgress()+CarDisplayPolicy.MIN_MANUAL_DP;}
    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putBoolean("status",status.isChecked());out.putInt("side",side.getSelectedItemPosition());
        out.putInt("dp",manualDp());out.putBoolean("landscape",preview.landscape);
        out.putString("selectedTheme",selectedTheme);
        out.putInt("pulsePalette",selectedPulsePalette);
    }
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private static LinearLayout.LayoutParams weight(){return new LinearLayout.LayoutParams(0,-2,1);}
    private TextView label(int name,int size,int color){
        TextView v=new TextView(this);v.setText(name);v.setTextSize(size);v.setTextColor(color);v.setPadding(0,dp(5),0,dp(7));return v;
    }
    private Button button(int title,Runnable action){
        Button b=new Button(this);b.setText(title);b.setAllCaps(false);b.setOnClickListener(v->action.run());return b;
    }

    /** A live, labelled layout thumbnail reusing the current theme art and actual grid. */
    private static final class ThemePreview extends View {
        private final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
        private final CarReferenceBackdrop backdrop;
        private CarReferenceBackdrop ramlBackdrop,lineBackdrop,pulseBackdrop,extraBackdrop;
        private String extraIdentity;
        private int pulsePalette;
        private String theme=CarEditionLayout.BLUE;
        private final Bitmap car;
        private boolean landscape=true,showStatus=false;
        private int side=CarDisplayPolicy.AUTO,manual=0;
        ThemePreview(Context c){
            super(c);backdrop=new CarReferenceBackdrop(getResources());
            car=BitmapFactory.decodeResource(getResources(),R.drawable.car_front);
            setContentDescription(c.getText(R.string.car_theme_preview_hint));
        }
        void setTheme(String value){theme=value;invalidate();}
        void setPulsePalette(int value){pulsePalette=CarPulsePalette.index(value);pulseBackdrop=null;invalidate();}
        void setLandscape(boolean value){landscape=value;invalidate();}
        void setSidePreview(int mode,int dp,boolean status){side=mode;manual=dp;showStatus=status;invalidate();}
        @Override protected void onDraw(Canvas c){
            super.onDraw(c);
            float aspect=landscape?16f/9f:9f/16f;
            float w=Math.min(getWidth()-6,(getHeight()-6)*aspect),h=w/aspect;
            if(w<=0||h<=0)return;
            float l=(getWidth()-w)/2,t=(getHeight()-h)/2;
            boolean raml=CarEditionLayout.RAML.equals(theme);
            if(raml&&ramlBackdrop==null)ramlBackdrop=new CarReferenceBackdrop(getResources(),true);
            boolean line=CarEditionLayout.LINE.equals(theme);
            if(line&&lineBackdrop==null)lineBackdrop=new CarReferenceBackdrop(getResources(),CarEditionLayout.LINE);
            boolean pulse=CarEditionLayout.PULSE.equals(theme);
            if(pulse&&pulseBackdrop==null)pulseBackdrop=new CarReferenceBackdrop(getResources(),theme,pulsePalette);
            boolean extra=CarEditionLayout.isNewSkin(theme);
            if(extra && !theme.equals(extraIdentity)){
                extraBackdrop=new CarReferenceBackdrop(getResources(),theme);
                extraIdentity=theme;
            }
            CarReferenceBackdrop current=extra?extraBackdrop:pulse?pulseBackdrop:line?lineBackdrop:raml?ramlBackdrop:backdrop;
            current.setBounds(Math.round(l),Math.round(t),Math.round(l+w),Math.round(t+h));current.draw(c);
            float top=showStatus?h*.048f:0f;
            float margin=landscape?w*manual/900f:0;
            float left=side==CarDisplayPolicy.LEFT?margin:0,right=side==CarDisplayPolicy.RIGHT?margin:0;
            float sx=(w-left-right)/16f,sy=(h-top)/24f;
            if(top>0){
                p.setColor(0xaa131f2c);c.drawRect(l,t,l+w,t+top,p);
                p.setColor(0xffbfd5e4);c.drawRect(l+w*.84f,t+top*.31f,l+w*.94f,t+top*.59f,p);
            }
            for(CarEditionLayout.Tile tile:CarEditionLayout.tiles(theme,landscape)){
                float x=l+left+tile.x*sx,y=t+top+tile.y*sy;
                RectF frame=new RectF(x+1,y+1,x+tile.w*sx-1,y+tile.h*sy-1);
                if(frame.isEmpty())continue;
                float r=Math.min(frame.height(),frame.width())*.14f;
                if(extra){
                    boolean side=CarEditionLayout.SIDE_A.equals(theme);
                    boolean orbit=CarEditionLayout.ORBIT.equals(theme);
                    p.setColor(side?0xffdfcfad:orbit?0xff22272a:0xe0112639);
                    c.drawRoundRect(frame,r,r,p);
                    p.setColor(side?0xff2a2318:orbit?0xffe2f466:0xffffdc9d);
                    p.setTextAlign(Paint.Align.CENTER);
                    p.setTextSize(Math.min(frame.height()*.30f,frame.width()*.13f));
                    c.drawText(getResources().getString(tile.kind.label),frame.centerX(),
                        frame.centerY()+p.getTextSize()*.33f,p);
                    continue;
                }
                if(pulse){
                    CarPulsePalette colors=CarPulsePalette.at(pulsePalette);
                    p.setColor(colors.panelTop);c.drawRoundRect(frame,r,r,p);
                    p.setColor(colors.ink);
                    if(tile.kind.name().equals("SPEED")){
                        float size=Math.min(frame.width()*.63f,frame.height()*.91f);
                        float cx=frame.left+frame.width()*.33f,cy=frame.centerY();
                        p.setColor(colors.dial);c.drawCircle(cx,cy,size*.5f,p);
                        c.drawCircle(frame.right-size*.25f,cy+size*.17f,size*.25f,p);
                        p.setColor(colors.accent);p.setStrokeWidth(Math.max(1,size*.035f));
                        c.drawLine(cx,cy,cx-size*.26f,cy-size*.25f,p);
                    }else{
                        p.setTextAlign(Paint.Align.CENTER);
                        p.setTextSize(Math.min(frame.height()*.32f,frame.width()*.16f));
                        c.drawText(getResources().getString(tile.kind.label),frame.centerX(),frame.centerY()+p.getTextSize()*.34f,p);
                    }
                    continue;
                }
                if(line){
                    p.setColor(tile.kind.name().equals("APPS")?0xff544de3:0xeaf2f6fc);
                    c.drawRoundRect(frame,r,r,p);
                    p.setColor(tile.kind.name().equals("APPS")?0xfff7f8ff:0xff233047);
                    p.setTextAlign(Paint.Align.CENTER);
                    p.setTextSize(Math.min(frame.height()*.32f,frame.width()*.16f));
                    c.drawText(getResources().getString(tile.kind.label),frame.centerX(),frame.centerY()+p.getTextSize()*.34f,p);
                    continue;
                }
                if(raml){
                    boolean dock=tile.kind==ch.deletescape.lawnchair.widget.car.CarWidgetRegistry.Kind.NAVIGATION;
                    p.setColor(dock?0xff542e1b:0xfffae2c3);
                    c.drawRoundRect(frame,dock?frame.height()*.49f:r,dock?frame.height()*.49f:r,p);
                    p.setColor(dock?0xfff8e0c3:0xff643820);
                    if(dock) {
                        for(int k=1;k<=5;k++) c.drawCircle(frame.left+frame.width()*k/6,frame.centerY(),frame.height()*.14f,p);
                    } else {
                        p.setTextAlign(Paint.Align.CENTER);
                        p.setTextSize(Math.min(frame.height()*.35f,frame.width()*.16f));
                        c.drawText(getResources().getString(tile.kind.label),frame.centerX(),
                                frame.centerY()+p.getTextSize()*.34f,p);
                    }
                    continue;
                }
                p.setColor(tile.kind.name().equals("MEDIA")?0xd3302548:0xc80d233d);
                if(landscape||!tile.kind.name().equals("SPEED"))c.drawRoundRect(frame,r,r,p);
                p.setColor(0xff2b72a5);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(.8f);
                if(landscape||!tile.kind.name().equals("SPEED"))c.drawRoundRect(frame,r,r,p);
                p.setStyle(Paint.Style.FILL);
                if(tile.kind.name().equals("SPEED")){
                    float radius=Math.min(frame.width()*.37f,frame.height()*.43f);
                    p.setColor(0xff2cc9fd);p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(Math.max(1,radius*.055f));
                    c.drawArc(frame.centerX()-radius,frame.top+frame.height()*.13f,frame.centerX()+radius,
                            frame.top+frame.height()*.13f+radius*2,158,224,false,p);
                    p.setStyle(Paint.Style.FILL);
                    if(car!=null){float cw=Math.min(frame.width()*.85f,frame.height()*.92f),ch=cw*car.getHeight()/(float)car.getWidth();
                        c.drawBitmap(car,null,new RectF(frame.centerX()-cw/2,frame.bottom-ch-2,frame.centerX()+cw/2,frame.bottom-2),p);}
                }else if(tile.kind.name().equals("MAP")){
                    p.setColor(0x664d8abb);p.setStrokeWidth(1);
                    for(int i=1;i<6;i++){
                        float portion=i/6f;
                        c.drawLine(frame.left,frame.top+frame.height()*portion,frame.right,frame.top+frame.height()*portion,p);
                        c.drawLine(frame.left+frame.width()*portion,frame.top,
                                frame.centerX()+(portion-.5f)*frame.width()*1.35f,frame.bottom,p);
                    }
                    p.setColor(0xff188cec);p.setStrokeWidth(2);
                    c.drawLine(frame.centerX(),frame.bottom-2,frame.centerX()+frame.width()*.13f,frame.top+2,p);
                }else{
                    p.setColor(0xff91b8d5);
                    c.drawCircle(frame.centerX(),frame.centerY(),Math.min(frame.width(),frame.height())*.14f,p);
                }
            }
        }
    }
}
