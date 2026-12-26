import java.nio.file.*;
import java.security.*;
import java.security.cert.X509Certificate;
import java.util.HexFormat;
public class OfficialCatalogSigner {
  public static void main(String[] args) throws Exception {
    char[] pass=System.getenv("KS_PASS").toCharArray();
    KeyStore store=KeyStore.getInstance(Path.of(args[0]).toFile(),pass);
    String alias=System.getenv("KEY_ALIAS");
    X509Certificate cert=(X509Certificate)store.getCertificate(alias);
    String sha1=HexFormat.of().formatHex(MessageDigest.getInstance("SHA-1").digest(cert.getEncoded()));
    String sha256=HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(cert.getEncoded()));
    if(!sha1.equals("02832ab211c7e303249edb8517b2b2e6f09ee0f6")||!sha256.equals("d37d7e20cddce4324f0f6f5d88b0995773fbacf4f1d898351d06887e3194eda3"))
      throw new SecurityException("Original official certificate mismatch; refusing to sign");
    PrivateKey key=(PrivateKey)store.getKey(alias,System.getenv("KEY_PASS").toCharArray());
    if(args.length==1){System.out.println("Verified official signing certificate SHA-1/SHA-256");return;}
    byte[] data=Files.readAllBytes(Path.of(args[1]));Signature signer=Signature.getInstance("SHA256withRSA");
    signer.initSign(key);signer.update(data);byte[] signed=signer.sign();
    signer.initVerify(cert.getPublicKey());signer.update(data);
    if(!signer.verify(signed))throw new SecurityException("Catalog signature verification failed");
    Files.write(Path.of(args[2]),signed);
  }
}
