package com.altabloh.app;
import java.util.HashMap;
import java.util.Map;

public class AppCoreGeneralNoticePolicyTest {
    private static int passed;
    private static void check(boolean valid){if(!valid)throw new AssertionError("case "+(passed+1));passed++;}
    public static void main(String[] args){
        String id="00000000-1234-4567-8899-0000000000ab";
        Map<String,String> data=new HashMap<>(Map.of("appId","altabloh","projectId","altabloh",
            "type","appcore_general_v2","notificationId",id,"appcoreNotificationId",id,"title","ع التابلوه","body","تنبيه"));
        AppCoreGeneralNoticePolicy.Notice notice=AppCoreGeneralNoticePolicy.parse(data);
        check(notice!=null&&notice.id.equals(id)&&notice.title.equals("ع التابلوه")&&notice.route==null);
        data.put("notificationId",id.toUpperCase(java.util.Locale.ROOT));
        check(AppCoreGeneralNoticePolicy.parse(data).id.equals(id));
        data.put("appcoreNotificationId","00000000-1234-4567-8899-0000000000ac");check(AppCoreGeneralNoticePolicy.parse(data)==null);
        data.put("appcoreNotificationId",id);data.put("route","#/home");
        check(AppCoreGeneralNoticePolicy.parse(data).route.equals("#/home"));
        data.put("route","https://example.test/");check(AppCoreGeneralNoticePolicy.parse(data).route==null);
        data.put("projectId","exmore");check(AppCoreGeneralNoticePolicy.parse(data)==null);
        data.put("projectId","altabloh");data.put("title"," ");check(AppCoreGeneralNoticePolicy.parse(data)==null);
        data.put("title","عنوان");data.put("body","X".repeat(1001));check(AppCoreGeneralNoticePolicy.parse(data)==null);
        data.put("body","Line one\nLine two");check(AppCoreGeneralNoticePolicy.parse(data)!=null);
        data.put("body","No\u0001");check(AppCoreGeneralNoticePolicy.parse(data)==null);
        long now=2*AppCoreGeneralNoticePolicy.RETENTION_MS;
        check(!AppCoreGeneralNoticePolicy.seen(0,now));
        check(AppCoreGeneralNoticePolicy.seen(now-300,now));
        check(!AppCoreGeneralNoticePolicy.seen(now-AppCoreGeneralNoticePolicy.RETENTION_MS-1,now));
        check(AppCoreGeneralNoticePolicy.seen(now+1,now));
        Map<String,Long> records=new HashMap<>();
        for(int i=0;i<260;i++)records.put(String.format("11111111-1234-4567-8899-%012x",i),now-i);
        records.put(id,now);records.put("corrupt",now);
        var purge=AppCoreGeneralNoticePolicy.discard(records,id,now);
        check(purge.size()==6&&purge.contains("corrupt")&&!purge.contains(id));
        check(purge.contains("11111111-1234-4567-8899-000000000103"));
        check(!purge.contains("11111111-1234-4567-8899-000000000000"));
        System.out.println("PASS "+passed+" general notice policy checks");
    }
}
