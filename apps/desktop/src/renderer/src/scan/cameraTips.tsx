/** The icons beside the tips on light and brightness: the scan desk's reminder and Camera setup. */
export const CAMERA_TIPS = {
  shade: <path d="M12 3v18M2.500 13a9.500 9.500 0 0 1 19 0z" />,
  brightness: (
    <>
      <circle cx={12} cy={12} r={3.5} />
      <path d="M12 5.500v-1M12 19.500v-1M5.500 12h-1M19.500 12h-1M7.400 7.400l-.7-.7M17.300 17.300l-.7-.7M7.400 16.600l-.7.7M17.300 6.700l-.7.7" />
    </>
  ),
  light: (
    <path d="M9 18h6M10 21h4M8.500 14.500A6 6 0 1 1 15.500 14.500c-.6.500-.9 1-.9 1.500h-5.200c0-.5-.3-1-.9-1.500zM3 3l18 18" />
  ),
  check: (
    <>
      <path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z" />
      <circle cx={12} cy={12} r={3} />
    </>
  ),
} as const;
