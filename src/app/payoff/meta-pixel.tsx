"use client";

import Script from "next/script";
import { useEffect } from "react";

// Meta (Facebook) pixel for the /payoff sales page only. Same pixel the SamCart checkout uses.
export const META_PIXEL_ID = "1309059346289379";

type Fbq = (...args: unknown[]) => void;

export function MetaPixel() {
  // Fire InitiateCheckout when a buy button (any link to SamCart) is clicked.
  // Navigation is untouched: the listener only records the event.
  useEffect(() => {
    function onClick(event: MouseEvent) {
      const link = (event.target as Element | null)?.closest?.("a[href*='samcart.com/products/']");
      if (!link) return;
      const w = window as unknown as { fbq?: Fbq; oaiq?: Fbq };
      if (typeof w.fbq === "function") w.fbq("track", "InitiateCheckout", { value: 37, currency: "USD" });
      if (w.oaiq) w.oaiq("measure", "checkout_started", { type: "contents" });
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return (
    <>
      <Script id="meta-pixel" strategy="afterInteractive">
        {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init','${META_PIXEL_ID}');
fbq('track','PageView');
fbq('track','ViewContent',{content_name:'The Financial Comeback System',content_type:'product',value:37,currency:'USD'});`}
      </Script>
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          height="1"
          width="1"
          style={{ display: "none" }}
          alt=""
          src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
        />
      </noscript>
    </>
  );
}
