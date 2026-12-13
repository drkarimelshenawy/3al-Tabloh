package com.altabloh.app;
import org.junit.Test;
import static org.junit.Assert.*;
public class ObdDiagnosticPolicyTest {
 @Test public void everyTransportDeniesClearWithoutExplicitConsentAndRejectsArbitraryCommands()throws Exception{
  for(Class<?> type:new Class<?>[]{TablohObdWifiPlugin.class,TablohObdSerialPlugin.class,TablohObdBlePlugin.class}){
   java.lang.reflect.Method policy=type.getDeclaredMethod("diagnosticAllowed",String.class,boolean.class);policy.setAccessible(true);
   assertEquals(false,policy.invoke(null,"04",false));assertEquals(false,policy.invoke(null,"04",true));
   assertEquals(true,policy.invoke(null,"01A0",false));assertEquals(true,policy.invoke(null,"0104",false));assertEquals(true,policy.invoke(null,"03",false));assertEquals(true,policy.invoke(null,"020C00",false));
   for(String safe:new String[]{"0600","0601","06FF","0900","0902"})assertEquals(true,policy.invoke(null,safe,false));
   for(String unsafe:new String[]{"0500","090A","060","060100","06GG","08","0800","2E1234","ATZ","ATSH7E0","0400","04\rATZ","010D\r04","random"})assertEquals(false,policy.invoke(null,unsafe,true));
  }
 }
}
