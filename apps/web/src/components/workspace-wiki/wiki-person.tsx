import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getInitials } from "@/lib/get-initials";

export function WikiPerson({
  name,
  image,
}: {
  name: string;
  image?: string | null;
}) {
  return (
    <>
      <Avatar className="size-6 text-[10px]">
        <AvatarImage src={image ?? ""} alt="" />
        <AvatarFallback>{getInitials(name)}</AvatarFallback>
      </Avatar>
      <span className="min-w-0 truncate">{name}</span>
    </>
  );
}
