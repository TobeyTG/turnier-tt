import {
  IconBrandGithub,
  IconBrandX,
  IconHome,
  IconUsers,
  IconTournament,
  IconSwords,
  IconBorderAll,
} from "@tabler/icons-react";
import { FloatingDock } from "../ui/floating-dock";

export default function Footer() {
  const links = [
    {
      title: "Startseite",
      icon: <IconHome className="h-full w-full text-gray-600" />,
      href: "/",
    },
    {
      title: "Spielklassenliste",
      icon: <IconTournament className="h-full w-full text-gray-600" />,
      href: "/division/list",
    },
    {
      title: "Spieler",
      icon: <IconUsers className="h-full w-full text-gray-600" />,
      href: "/players",
    },
    {
      title: "Spielpartien",
      icon: <IconSwords className="h-full w-full text-gray-600" />,
      href: "/matches",
    },
    {
      title: "Gruppen",
      icon: <IconBorderAll className="h-full w-full text-gray-600" />,
      href: "/groups",
    },
    {
      title: "Twitter",
      icon: <IconBrandX className="h-full w-full text-gray-600" />,
      href: "#",
    },
    {
      title: "GitHub",
      icon: <IconBrandGithub className="h-full w-full text-gray-600" />,
      href: "#",
    },
  ];

  return (
    <div className="fixed bottom-0 left-0 flex w-full items-center justify-center">
      <FloatingDock items={links} />
    </div>
  );
}
