package ch.deletescape.lawnchair.widget.car;

import android.app.AlertDialog;
import android.content.ComponentName;
import android.content.Context;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import ch.deletescape.lawnchair.R;
import ch.deletescape.lawnchair.widget.car.CarDockPreferences.Destination;
import ch.deletescape.lawnchair.widget.car.CarDockPreferences.Slot;
import ch.deletescape.lawnchair.widget.car.CarDockPreferences.Style;

/** Single configuration surface for the native rail. Nothing is saved until Apply. */
final class CarDockEditor {
    private CarDockEditor() {}
    static void show(CarWidgetSurface host,int id){
        if(!(host.getParent() instanceof CarWidgetHostView))return;
        CarWidgetHostView nativeHost=(CarWidgetHostView)host.getParent();
        Context c=host.getContext();
        int[] bounds=host.launcher().carDockBounds(nativeHost);
        if(bounds==null)return;
        int[] size={bounds[0],bounds[1]};
        Style draft=CarDockPreferences.read(c,id);
        ScrollView scroll=new ScrollView(c);
        LinearLayout content=new LinearLayout(c);content.setOrientation(LinearLayout.VERTICAL);
        int inset=dp(c,16);
        content.setPadding(inset,0,inset,inset);
        scroll.addView(content);
        TextView error=new TextView(c);error.setTextColor(0xffef796d);error.setVisibility(View.GONE);
        content.addView(error);
        CarWidgetSurface preview=new CarWidgetSurface(c,id,CarWidgetRegistry.Kind.NAVIGATION);
        preview.setDockPreview(draft);
        preview.setContentDescription(c.getText(R.string.car_dock_preview));
        content.addView(preview,new LinearLayout.LayoutParams(dp(c,280),dp(c,62)));
        Button count=new Button(c),iconSize=new Button(c),width=new Button(c),height=new Button(c);
        LinearLayout geometry=new LinearLayout(c);
        addButton(geometry,width);addButton(geometry,height);content.addView(geometry);
        LinearLayout detail=new LinearLayout(c);
        addButton(detail,count);addButton(detail,iconSize);content.addView(detail);
        TextView[] labels=new TextView[draft.slots.length];
        LinearLayout[] rows=new LinearLayout[draft.slots.length];
        Button[] previous=new Button[draft.slots.length],next=new Button[draft.slots.length];
        int[] profileLabels={R.string.car_dock_small,R.string.car_dock_reference,R.string.car_dock_large};
        Runnable render=()->{
            error.setVisibility(View.GONE);
            width.setText(c.getString(R.string.car_dock_width,size[0]));
            height.setText(c.getString(R.string.car_dock_height,size[1]));
            count.setText(c.getString(R.string.car_dock_count,draft.count));
            iconSize.setText(c.getString(R.string.car_dock_size_title,c.getText(profileLabels[draft.iconSize])));
            float actualW=Math.max(1,host.getWidth())*(float)size[0]/bounds[0];
            float actualH=Math.max(1,host.getHeight())*(float)size[1]/bounds[1];
            float rate=Math.min(dp(c,270)/actualW,dp(c,134)/actualH);
            LinearLayout.LayoutParams lp=(LinearLayout.LayoutParams)preview.getLayoutParams();
            int pw=Math.max(dp(c,17),Math.round(actualW*rate)),ph=Math.max(dp(c,17),Math.round(actualH*rate));
            if(lp.width!=pw||lp.height!=ph){lp.width=pw;lp.height=ph;lp.gravity=android.view.Gravity.CENTER_HORIZONTAL;preview.setLayoutParams(lp);}
            preview.refreshShortcutIcons();
            for(int i=0;i<draft.slots.length;i++){
                rows[i].setVisibility(i<draft.count?View.VISIBLE:View.GONE);
                previous[i].setEnabled(i>0);next[i].setEnabled(i<draft.count-1);
                Slot slot=draft.slots[i];
                CharSequence name=c.getText(slot.destination.label);
                if(slot.destination==Destination.APP){
                    ComponentName app=ComponentName.unflattenFromString(slot.component);
                    if(app!=null)try{
                        ActivityInfo info=c.getPackageManager().getActivityInfo(app,0);
                        name=info.loadLabel(c.getPackageManager());
                    }catch(PackageManager.NameNotFoundException ignored){}
                }
                CharSequence icon=slot.icon==CarDockPreferences.AUTO_ICON?c.getText(R.string.car_dock_auto_icon):
                        c.getText(Destination.values()[slot.icon].label);
                labels[i].setText(c.getString(R.string.car_dock_slot,i+1,name,icon));
            }
        };
        count.setOnClickListener(v->chooseNumber(c,R.string.car_dock_count_title,1,CarDockPreferences.MAX_SLOTS,
                draft.count,n->{draft.count=n;render.run();}));
        width.setOnClickListener(v->chooseNumber(c,R.string.car_dock_width_title,bounds[2],bounds[4],size[0],
                n->{size[0]=n;render.run();}));
        height.setOnClickListener(v->chooseNumber(c,R.string.car_dock_height_title,bounds[3],bounds[5],size[1],
                n->{size[1]=n;render.run();}));
        iconSize.setOnClickListener(v->{
            CharSequence[] names=new CharSequence[profileLabels.length];
            for(int j=0;j<names.length;j++)names[j]=c.getText(profileLabels[j]);
            new AlertDialog.Builder(c).setTitle(R.string.car_dock_icon_size).setSingleChoiceItems(names,draft.iconSize,
                    (d,j)->{draft.iconSize=j;render.run();d.dismiss();})
                    .setNegativeButton(android.R.string.cancel,null).show();
        });
        for(int i=0;i<draft.slots.length;i++){
            final int at=i;
            LinearLayout row=new LinearLayout(c);row.setOrientation(LinearLayout.VERTICAL);
            rows[i]=row;
            TextView title=new TextView(c);title.setTextSize(16);title.setPadding(0,inset,0,0);
            labels[i]=title;row.addView(title);
            LinearLayout controls=new LinearLayout(c);
            Button action=new Button(c);action.setText(R.string.car_dock_destination);
            action.setOnClickListener(v->{
                Destination[] options=Destination.values();
                CharSequence[] names=new CharSequence[options.length];
                for(int j=0;j<names.length;j++)names[j]=c.getText(options[j].label);
                new AlertDialog.Builder(c).setTitle(R.string.car_dock_destination)
                    .setItems(names,(d,choice)->{
                        Slot before=draft.slots[at];Destination dest=options[choice];
                        if(dest==Destination.APP)host.pickInstalledApp(component->{
                            draft.slots[at]=new Slot(dest,before.icon,component.flattenToString());render.run();
                        });else {draft.slots[at]=new Slot(dest,before.icon,"");render.run();}
                    }).show();
            });
            Button icon=new Button(c);icon.setText(R.string.car_dock_icon);
            icon.setOnClickListener(v->{
                Destination[] options=Destination.values();
                CharSequence[] names=new CharSequence[Destination.APP.ordinal()+1];
                names[0]=c.getText(R.string.car_dock_auto_icon);
                for(int j=1;j<names.length;j++)names[j]=c.getText(options[j-1].label);
                new AlertDialog.Builder(c).setTitle(R.string.car_dock_icon)
                    .setSingleChoiceItems(names,draft.slots[at].icon+1,(d,choice)->{
                        Slot before=draft.slots[at];
                        draft.slots[at]=new Slot(before.destination,choice-1,before.component);
                        render.run();d.dismiss();
                    }).setNegativeButton(android.R.string.cancel,null).show();
            });
            previous[i]=new Button(c);previous[i].setText("↑");
            previous[i].setContentDescription(c.getText(R.string.car_dock_earlier));
            previous[i].setOnClickListener(v->{swap(draft,at,at-1);render.run();});
            next[i]=new Button(c);next[i].setText("↓");
            next[i].setContentDescription(c.getText(R.string.car_dock_later));
            next[i].setOnClickListener(v->{swap(draft,at,at+1);render.run();});
            addButton(controls,action);addButton(controls,icon);
            controls.addView(previous[i],new LinearLayout.LayoutParams(dp(c,48),-2));
            controls.addView(next[i],new LinearLayout.LayoutParams(dp(c,48),-2));
            row.addView(controls);content.addView(row);
        }
        Button reset=new Button(c);reset.setText(R.string.car_dock_reset);content.addView(reset);
        reset.setOnClickListener(v->{
            Style defaults=CarDockPreferences.defaults(c);
            System.arraycopy(defaults.slots,0,draft.slots,0,draft.slots.length);
            draft.count=defaults.count;draft.iconSize=defaults.iconSize;render.run();
        });
        render.run();
        AlertDialog dialog=new AlertDialog.Builder(c).setTitle(R.string.car_dock_configure).setView(scroll)
                .setNegativeButton(android.R.string.cancel,null)
                .setNeutralButton(R.string.car_dock_move,(d,w)->host.launcher().moveCarDock(nativeHost))
                .setPositiveButton(R.string.car_dock_save,null).create();
        dialog.setOnShowListener(d->dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
            if(!host.launcher().resizeCarDock(nativeHost,size[0],size[1])){
                error.setText(R.string.car_dock_no_space);error.setVisibility(View.VISIBLE);scroll.smoothScrollTo(0,0);
                return;
            }
            CarDockPreferences.save(c,id,draft);host.refreshShortcutIcons();dialog.dismiss();
        }));
        dialog.show();
    }
    private static void swap(Style style,int a,int b){
        if(a<0||b<0||a>=style.count||b>=style.count)return;
        Slot s=style.slots[a];style.slots[a]=style.slots[b];style.slots[b]=s;
    }
    private static int dp(Context c,int n){return Math.round(c.getResources().getDisplayMetrics().density*n);}
    private static void addButton(LinearLayout row,Button b){
        row.addView(b,new LinearLayout.LayoutParams(0,ViewGroup.LayoutParams.WRAP_CONTENT,1));
    }
    interface NumberChoice{void set(int n);}
    private static void chooseNumber(Context c,int title,int min,int max,int value,NumberChoice answer){
        CharSequence[] names=new CharSequence[max-min+1];
        for(int j=0;j<names.length;j++)names[j]=String.format(java.util.Locale.getDefault(),"%d",min+j);
        new AlertDialog.Builder(c).setTitle(title).setSingleChoiceItems(names,value-min,(d,j)->{
            answer.set(min+j);d.dismiss();
        }).setNegativeButton(android.R.string.cancel,null).show();
    }
}
