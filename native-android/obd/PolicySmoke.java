package eg.altabloh.obd;
public final class PolicySmoke {
 public static void main(String[] ignored) {
  for(String command:new String[]{"ATZ","ATE0","010C","03","07","0A"}) {
   if(!ObdReadPolicy.allow(command).equals(command))throw new AssertionError("allowed command rejected");
  }
  for(String command:new String[]{"04","14","ATSH7E0","2F","03\r04","010C\n04"}) {
   try{ObdReadPolicy.allow(command);throw new AssertionError("unsafe command passed");}
   catch(IllegalArgumentException expected){}
  }
  for(int speed:new int[]{9600,19200,38400,57600,115200,230400}) {
    if(ObdReadPolicy.validBaud(speed)!=speed)throw new AssertionError("USB speed denied");
  }
  for(int speed:new int[]{0,4800,12345,1000000}) {
    try{ObdReadPolicy.validBaud(speed);throw new AssertionError("unsupported baud allowed");}
    catch(IllegalArgumentException expected){}
  }
  for(String host:new String[]{"192.168.0.10","10.0.0.1","172.16.1.100","169.254.1.10"}) {
   if(!ObdReadPolicy.localIpv4(host).equals(host))throw new AssertionError("private IP denied");
  }
  for(String host:new String[]{"8.8.8.8","localhost","127.0.0.1","192.168.1.255","192.168.1.0","172.32.0.1","0.0.0.0"}) {
   try{ObdReadPolicy.localIpv4(host);throw new AssertionError("nonlocal IP passed");}
   catch(IllegalArgumentException expected){}
  }
 }
}
