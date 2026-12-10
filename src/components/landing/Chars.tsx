type CharsProps = {
  text: string;
  className?: string;
};

export function Chars({ text, className }: CharsProps) {
  return (
    <>
      {Array.from(text).map((char, index) => (
        <span
          key={`${char}-${index}`}
          data-char
          className={className}
          style={{ display: "inline-block", whiteSpace: "pre" }}
        >
          {char}
        </span>
      ))}
    </>
  );
}
