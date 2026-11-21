package eg.altabloh.obd;
import java.util.Collections;
import java.util.HashSet;
import java.util.Arrays;
import java.util.Set;

/** Strictly read-only ELM327/STN command allowlist. No pass-through or custom CAN frames. */
public final class ObdReadPolicy {
  private static final Set<String> COMMANDS = Collections.unmodifiableSet(new HashSet<>(Arrays.asList(
    "ATZ","ATE0","ATL0","ATS0","ATH0","ATSP0","ATI","ATDPN","0100","0120","0140","0101","010C","010D","0105","0104","010F","010B","0111","0106","0107","010E","0110","012F","0142","03","07","0A"
  )));
  private ObdReadPolicy() {}
  public static String allow(String command) {
    if(command == null || !COMMANDS.contains(command)) throw new IllegalArgumentException("obd-command-not-allowed");
    return command;
  }
  public static String localIpv4(String host) {
    if(host == null || !host.matches("(?:[0-9]{1,3}\\.){3}[0-9]{1,3}")) throw new IllegalArgumentException("obd-local-ip-required");
    String[] parts=host.split("\\.");
    int[] ip=new int[4];
    for(int i=0;i<4;i++) {
      ip[i]=Integer.parseInt(parts[i]);
      if(ip[i]>255) throw new IllegalArgumentException("obd-local-ip-required");
    }
    boolean local=ip[0]==10 || (ip[0]==172&&ip[1]>=16&&ip[1]<=31) ||
      (ip[0]==192&&ip[1]==168) || (ip[0]==169&&ip[1]==254);
    if(!local || ip[3]==0 || ip[3]==255) throw new IllegalArgumentException("obd-local-ip-required");
    return host;
  }
  public static int validBaud(int rate) {
    if(rate==9600||rate==19200||rate==38400||rate==57600||rate==115200||rate==230400)return rate;
    throw new IllegalArgumentException("obd-invalid-baud-rate");
  }
  public static int validPort(int port) {
    if(port<1||port>65535) throw new IllegalArgumentException("obd-invalid-port");
    return port;
  }
}
