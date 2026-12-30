import {
  MessageCircle,
  MessagesSquare,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  BriefcaseBusiness,
  BookOpen,
  BookmarkCheck,
  Bookmark,
  ChevronRight,
  CheckCheck,
  Check,
  ChevronDown,
  CircleHelp,
  Download,
  EllipsisVertical,
  FileText,
  FileUp,
  Frown,
  GraduationCap,
  History,
  Info,
  Leaf,
  LockKeyhole,
  Menu,
  Meh,
  MessageSquarePlus,
  NotebookText,
  Paperclip,
  Plus,
  Search,
  SendHorizontal,
  Smile,
  Sparkles,
  Trash2,
  X,
  ShieldCheck,
  Clock3,
  Database,
  Coins,
  Activity,
  UserRound,
  Brain,
  ChartNoAxesColumn,
  Code,
  CalendarDays,
} from "lucide";
const map = {
  MessageCircle,
  MessagesSquare,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  BriefcaseBusiness,
  BookOpen,
  BookmarkCheck,
  Bookmark,
  ChevronRight,
  CheckCheck,
  Check,
  ChevronDown,
  CircleHelp,
  Download,
  EllipsisVertical,
  FileText,
  FileUp,
  Frown,
  GraduationCap,
  History,
  Info,
  Leaf,
  LockKeyhole,
  Menu,
  Meh,
  MessageSquarePlus,
  NotebookText,
  Paperclip,
  Plus,
  Search,
  SendHorizontal,
  Smile,
  Sparkles,
  Trash2,
  X,
  ShieldCheck,
  Clock3,
  Database,
  Coins,
  Activity,
  UserRound,
  Brain,
  ChartNoAxesColumn,
  Code,
  CalendarDays,
};
export const icon = (name, size = 20) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
  map[name]
    .map(
      ([tag, attributes]) =>
        "<" +
        tag +
        " " +
        Object.entries(attributes)
          .map(([k, v]) => k + '="' + v + '"')
          .join(" ") +
        "/>",
    )
    .join("") +
  "</svg>";
export const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
export const logo = '<img src="/mark.svg" alt="" width="44" height="44">';
export const button = (
  action,
  label,
  symbol,
  style = "bare",
  visible = false,
) =>
  '<button data-do="' +
  esc(action) +
  '" class="' +
  style +
  '" aria-label="' +
  esc(label) +
  '" title="' +
  esc(label) +
  '">' +
  (symbol ? icon(symbol) : "") +
  (visible ? "<span>" + esc(label) + "</span>" : "") +
  "</button>";
export const time = (n) =>
  new Date(n).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
export const number = (n) => n.toLocaleString("en-US");
export const feedback = ["Happy", "Neutral", "Not happy"];
export const total = (turns) =>
  turns
    .flatMap((m) => m.stages)
    .reduce(
      (acc, s) => ({
        input: acc.input + s.input,
        output: acc.output + s.output,
        cost: acc.cost + s.cost,
      }),
      { input: 0, output: 0, cost: 0 },
    );
export const usage = (t) => number(t.input + t.output) + " tokens";
export const title = (c) => c.turns[0]?.q.slice(0, 58) || "New conversation";
export const privacy =
  "History stays in this browser. Anyone using this browser profile can read it. Delete a chat to remove it. Résumé documents and extracted text are never saved. Only the skill profile in your chat persists. With live search, a role query or a summary of skills, qualification and experience goes to Alumnx. Use only your own résumé or a fictional sample.";
