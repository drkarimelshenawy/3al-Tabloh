package ch.deletescape.lawnchair.widget.car;

import android.app.AlertDialog;
import android.content.ComponentName;
import android.content.Context;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Button;
import ch.deletescape.lawnchair.R;
import ch.deletescape.lawnchair.widget.car.CarDockPreferences.Destination;
import ch.deletescape.lawnchair.widget.car.CarDockPreferences.Slot;

final class CarDockEditor {
    private CarDockEditor() {}
    static void show(CarWidgetSurface host,int id){
        Context c=host.getContext();
        Slot[] draft=CarDockPreferences.read(c,id);
        ScrollView scroll=new ScrollView(c);
        LinearLayout content=new LinearLayout(c);content.setOrientation(LinearLayout.VERTICAL);
        int inset=Math.round(c.getResources().getDisplayMetrics().density*16);
        content.setPadding(inset,0,inset,inset);
        scroll.addView(content);
        TextView[] labels=new TextView[draft.length];
        Runnable render=()->{
            for(int i=0;i<draft.length;i++){
                Slot slot=draft[i];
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
        for(int i=0;i<draft.length;i++){
            final int at=i;
            LinearLayout row=new LinearLayout(c);row.setOrientation(LinearLayout.VERTICAL);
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
                        Slot previous=draft[at];Destination dest=options[choice];
                        if(dest==Destination.APP)host.pickInstalledApp(component->{
                            draft[at]=new Slot(dest,previous.icon,component.flattenToString());render.run();
                        });else {draft[at]=new Slot(dest,previous.icon,"");render.run();}
                    }).show();
            });
            Button icon=new Button(c);icon.setText(R.string.car_dock_icon);
            icon.setOnClickListener(v->{
                Destination[] options=Destination.values();
                CharSequence[] names=new CharSequence[Destination.APP.ordinal()+1];
                names[0]=c.getText(R.string.car_dock_auto_icon);
                for(int j=1;j<names.length;j++)names[j]=c.getText(options[j-1].label);
                new AlertDialog.Builder(c).setTitle(R.string.car_dock_icon)
                    .setSingleChoiceItems(names,draft[at].icon+1,(d,choice)->{
                        Slot previous=draft[at];
                        draft[at]=new Slot(previous.destination,choice-1,previous.component);
                        render.run();d.dismiss();
                    }).setNegativeButton(android.R.string.cancel,null).show();
            });
            controls.addView(action,new LinearLayout.LayoutParams(0,ViewGroup.LayoutParams.WRAP_CONTENT,1));
            controls.addView(icon,new LinearLayout.LayoutParams(0,ViewGroup.LayoutParams.WRAP_CONTENT,1));
            row.addView(controls);content.addView(row);
        }
        render.run();
        AlertDialog dialog=new AlertDialog.Builder(c).setTitle(R.string.car_dock_configure).setView(scroll)
                .setNegativeButton(android.R.string.cancel,null).setNeutralButton(R.string.car_dock_reset,null)
                .setPositiveButton(R.string.car_dock_save,(d,w)->{
                    CarDockPreferences.save(c,id,draft);host.refreshShortcutIcons();
                }).create();
        dialog.setOnShowListener(d->dialog.getButton(AlertDialog.BUTTON_NEUTRAL).setOnClickListener(v->{
            Slot[] defaults=CarDockPreferences.defaults();
            System.arraycopy(defaults,0,draft,0,draft.length);render.run();
        }));
        dialog.show();
    }
}
