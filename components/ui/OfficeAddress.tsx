import { Chunks } from "@/components/ui/Chunks";
import { officeAddressParts, type OfficeKey } from "@/lib/site";

/**
 * 拠点の住所（〒つき）。「相模原／市南区」のように、市区・町名の途中で折り返さない。
 * 下線の出るリンクの中では、塊にも下線を引く（hover:[&_.ib]:underline）。
 */
export function OfficeAddress({ office }: { office: OfficeKey }) {
  return <Chunks parts={officeAddressParts(office)} />;
}
