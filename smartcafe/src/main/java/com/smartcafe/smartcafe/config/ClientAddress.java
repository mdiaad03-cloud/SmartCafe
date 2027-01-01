package com.smartcafe.smartcafe.config;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.Arrays;
import java.util.HexFormat;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import jakarta.servlet.http.HttpServletRequest;
// The one place that decides which address a request counts for in the rate limits.
@Component
public class ClientAddress {
    private final boolean trustCloudflareIp;
    public ClientAddress(@Value("${app.trust-cloudflare-ip:false}") boolean trustCloudflareIp){
        this.trustCloudflareIp=trustCloudflareIp;
    }
    public String of(HttpServletRequest request){
        String cloudflare=trustCloudflareIp?request.getHeader("CF-Connecting-IP"):null;
        return toKey(cloudflare!=null&&!cloudflare.isBlank()?cloudflare.strip():request.getRemoteAddr());
    }
    // One home or phone gets a whole IPv6 /64, so the address counts by its first 64 bits.
    static String toKey(String ip){
        if(ip==null||ip.indexOf(':')<0){
            return String.valueOf(ip);
        }
        try{
            byte[] address=InetAddress.getByName(ip).getAddress();
            return address.length==16?HexFormat.of().formatHex(Arrays.copyOf(address, 8)):InetAddress.getByAddress(address).getHostAddress();
        }catch(UnknownHostException e){
            return ip;
        }
    }
}
