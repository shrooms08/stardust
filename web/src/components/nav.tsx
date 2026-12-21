"use client";

import * as m from "motion/react-m";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icon";

const ITEMS: { href: string; name: string; icon: IconName }[] = [
  { href: "/", name: "Home", icon: "home" },
  { href: "/pay", name: "Pay", icon: "pay" },
  { href: "/savings", name: "Savings", icon: "star" },
];

/** The bottom menu. The dark pill glides to the current item. */
export function Nav() {
  const path = usePathname();
  return (
    <nav className="nav" aria-label="App">
      {ITEMS.map(({ href, name, icon }) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>
          {path === href && <m.span layoutId="nav-pill" className="glide" style={{ borderRadius: 999 }} />}
          <Icon name={icon} />
          <span>{name}</span>
        </Link>
      ))}
    </nav>
  );
}
