import { render } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { WikiIcon } from "./wiki-icon";

it("shows the default icon for a name inherited from Object", () => {
  const { container } = render(
    <WikiIcon icon="lucide:constructor:gray" kind="page" />,
  );
  expect(container.querySelector("svg")).not.toBeNull();
});
