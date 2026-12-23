// Seeded multi-file cases. The student sees a working tree, not the answer key.
// Renderers and state models take the same frozen contract and fault switches.
(function(root, build) {
  const api = build();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Projects = api;
})(globalThis, function() {
  "use strict";

  const family = (id, title, description, faults) => ({
    id, title, description, bugs: Object.entries({...faults, multiple: "Two interacting defects",
      test: "Faulty test", docs: "Misleading Javadoc", ambiguous: "Incomplete requirement", clean: "Correct implementation"
    }).map(([id, title]) => ({id, title}))
  });
  const families = [
    family("ledger", "Shared wallet", "Follow a mutable object through a constructor and a second reference.",
      {shadow: "Constructor shadowing error", alias: "Copy instead of alias"}),
    family("dispatch", "Live scoreboard", "Follow an event from a scoring policy to a display.",
      {overload: "Overload instead of override", stale: "Stale notification"}),
    family("readings", "Sensor log", "Read an actual text file, filter records and handle bad input.",
      {cutoff: "Exclusive cutoff", stop: "Premature end of file"})
  ];
  function diagnose(kind, cause, fix, hint) { return {kind, cause, fix, hint}; }
  function edge(from,to,kind) { return {from,to,kind}; }
  function blank(file, before, why, alternatives = []) {
    return {file, before, answer:before, alternatives, why};
  }
  function frame(step, stack, vars) { return {step, stack, vars}; }
  function level(n) { return [1,2,3].includes(+n) ? +n : 1; }
  function make({family, seed=1, bug, depth=1, size=1}={}) {
    const info = families.find(f => f.id === family) || families[0];
    const fault = info.bugs.find(f => f.id === bug) || info.bugs[0];
    const x = Math.imul(seed >>> 0, 2654435761) >>> 0;
    const params = Object.freeze({depth:level(depth), size:level(size), x, incomplete:fault.id === "ambiguous"});
    const p = ({ledger, dispatch, readings})[info.id](params);
    const flags = Object.freeze({
      [fault.id]:true,
      ...(fault.id === "multiple" ? {[info.bugs[0].id]:true, [info.bugs[1].id]:true} : {})
    });
    const reference = p.render({});
    const files = p.render(flags);
    const cases = p.rows.map(([args, why]) => {
      const {value, trace} = p.simulate(args,flags);
      const expected = String(p.oracle(args));
      const actual = String(value);
      return {call:p.call(args), expected, actual, why, trace, args};
    });
    const main = cases[0];
    const junit = p.suite(cases);
    if (flags.test) {
      reference[p.name+"Test.java"] = junit;
      files[p.name+"Test.java"] = p.suite(cases,true);
    }
    const notes = {
      clean: diagnose("No known defect",
        "All supplied outcomes follow the contract. A passing example alone does not establish correctness. "+p.clean,
        "Leave the implementation unchanged unless you can supply a counterexample. "+p.probe,
        "Check the smallest input, the exact boundary and a sequence with more than one update."),
      ambiguous: diagnose("Clarification required", p.question, p.policy, p.clue),
      docs: diagnose("Misleading Javadoc", p.docIssue, p.docFix, "Compare the run method’s comment with the requirement. Which promise is authoritative?"),
      test: diagnose("Faulty test",
        `The first assertion expects ${Number(main.expected)+1}. Deriving the outcome for ${main.call} gives ${main.expected}. The production code agrees with the requirement.`,
        `Correct the first expected value to ${main.expected}. ${p.probe}`,
        "Compute the first expected value on paper before reading the test assertion."),
      ...p.issues
    };
    return {
      title: info.title, summary:p.summary, spec:p.spec, plan:p.plan, files, reference,
      call: main.call, expected:main.expected, actual:main.actual, trace:main.trace,
      cases:cases.map(({call,expected,actual,why})=>({call,expected,actual,why})),
      junit, diagnosis:notes[fault.id], change:p.change, completion:p.completion,
      metrics:{productionFiles:Object.keys(p.render({})).length, inputSteps:params.size,
        callLayers:params.depth, relationships:p.relations.length,
        observedFrames:Math.max(...main.trace.map(r=>r.stack.length))},
      relations:p.relations, design:p.design
    };
  }

  // The application has no dependency on JUnit. These sources target JUnit Jupiter.
  function suite(name, file=false) {
    return (cases, wrong=false) => {
      const methods = cases.map(({call,expected,args}, i) => {
        const exception = /^[A-Za-z]+Exception$/.test(expected);
        const check = exception
          ? `assertThrows(${expected}.class, () -> ${file ? "SensorLog.run(path)" : call});`
          : `assertEquals(${Number(expected)+(wrong && i===0 ? 1 : 0)}, ${file ? "SensorLog.run(path)" : call});`;
        return `    @Test
    void case${i+1}()${file ? " throws IOException" : ""} {
${file ? `        Path path = dir.resolve("input.txt");
        Files.writeString(path, ${JSON.stringify(args.join("\n"))});
` : ""}        ${check}
    }`;
      });
      return `import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
${file ? `import org.junit.jupiter.api.io.TempDir;
import java.nio.file.*;
import java.io.IOException;
` : ""}
class ${name}Test {
${file ? "    @TempDir Path dir;\n\n" : ""}${methods.join("\n\n")}
}
`;
    };
  }

  function ledger({x,depth,size,incomplete}) {
    const cap=25+x%51, start=2+(x>>>8)%7;
    const credits=Array.from({length:size},(_,i)=>1+((x>>>(12+i*4))%5));
    const steps=depth>1, layer=depth>2;
    function render(f) {
      const src = {
        "WalletSession.java":`public final class WalletSession {
    /** Return the ${f.docs ? "opening balance before any deposits" : "balance after all deposits"}. */
    public static int run(int opening, int... credits) {
        Wallet owner = new Wallet(opening);
        Wallet counter = ${f.alias ? "new Wallet(owner.balance())" : "owner"};
${steps ? "        Desk desk = new Desk(counter);\n" : ""}        for (int credit : credits) {
            ${layer ? "new Clerk().process(desk, credit)" : steps ? "desk.accept(credit)" : "counter.deposit(credit)"};
        }
        return owner.balance();
    }
}
`,
        "Wallet.java":`public final class Wallet {
    private static final int LIMIT = ${cap};
    private int balance;

    public Wallet(int balance) {
        if (balance < 0 || balance > LIMIT) {
            throw new IllegalArgumentException();
        }
        ${f.shadow ? "" : "this."}balance = balance;
    }

    public void deposit(int amount) {
        if (amount < 0) {
            throw new IllegalArgumentException();
        }
        balance += Math.min(amount, LIMIT - balance);
    }

    public int balance() { return balance; }
}
`
      };
      if (steps) src["Desk.java"]=`final class Desk {
    private final Wallet wallet;
    Desk(Wallet wallet) { this.wallet = wallet; }

    void accept(int credit) { wallet.deposit(credit); }
}
`;
      if (layer) src["Clerk.java"]=`final class Clerk {
    void process(Desk desk, int credit) {
        desk.accept(credit);
    }
}
`;
      return src;
    }
    function simulate([opening,...amounts],f) {
      const stack=["WalletSession.run"], trace=[];
      if (opening<0 || opening>cap) return {value:"IllegalArgumentException",trace};
      const owner={balance:f.shadow ? 0 : opening};
      const counter=f.alias ? {balance:owner.balance} : owner;
      trace.push(frame("Construct wallet",stack.concat("Wallet.<init>"),{opening,"this.balance":owner.balance}));
      trace.push(frame("Bind counter",stack,{owner:"W1",counter:f.alias?"W2":"W1","owner == counter":owner===counter}));
      for (const credit of amounts) {
        if (credit<0) return {value:"IllegalArgumentException",trace};
        const before=counter.balance;
        counter.balance+=Math.min(credit,cap-counter.balance);
        trace.push(frame("Deposit through counter",stack.concat(layer?["Clerk.process"]:[],steps?["Desk.accept"]:[],"Wallet.deposit"),
          {credit,before,"counter.balance":counter.balance,"owner.balance":owner.balance}));
      }
      trace.push(frame("Return owner balance",stack,{result:owner.balance}));
      return {value:owner.balance,trace};
    }
    const rows=[
      [[start,...credits],"Nonzero opening and positive credits exercise construction and sharing together."],
      [[start],"No credits isolates the constructor."],[[0,3],"Starting at zero isolates sharing."],
      [[0,0],"A zero deposit must leave zero unchanged."],
      [[cap+1],"An excessive opening is invalid."],[[start,-1],"Reject a negative deposit."],
      [[cap],"The limit itself is valid."]
    ];
    if (!incomplete) rows.push([[cap-1,2147483647],"Clamp before adding to prevent integer overflow."]);
    const relations=[edge("WalletSession","Wallet","creates")];
    if (steps) relations.push(edge("Desk","Wallet","references"),edge("WalletSession","Desk","creates"));
    if (layer) relations.push(edge("WalletSession","Clerk","creates"),edge("Clerk","Desk","uses"));
    return {
      name:"WalletSession",render,simulate,rows,relations,
      oracle:([initial,...xs]) => initial<0||initial>cap||xs.some(v=>v<0) ? "IllegalArgumentException" :
        Math.min(cap, xs.reduce((sum,v)=>sum+v,initial)),
      suite:suite("WalletSession"),call:args=>`WalletSession.run(${args.join(", ")})`,
      summary:"A customer checks the balance after depositing credits at a counter. Track which reference owns each change.",
      spec:`Use a non-null credit array. The wallet starts at the opening balance, from 0 through ${cap}. Reject other openings and negative deposits with IllegalArgumentException. The counter updates the customer's existing wallet. Return its final balance. ${incomplete ? "The balance must never exceed the limit." : "When a deposit exceeds the remaining room, accept only what fits."}`,
      plan:["Construct a wallet with a valid opening balance.","Give the counter the same wallet reference.","Apply deposits in order, preserving the limit. Read the original wallet."],
      completion:blank("Wallet.java","this.balance = balance;","The parameter hides the instance field. Only the qualified left-hand side updates this wallet.",["this.balance = (balance);"]),
      issues:{
        shadow: diagnose("Constructor shadowing error","Both balance names resolve to the constructor parameter. The field keeps Java’s default 0.",
          "Write this.balance = balance; and retest with a positive opening and no deposits.","What is the receiver on the left of the constructor assignment?"),
        alias: diagnose("Copy instead of alias","The counter object starts with equal contents but has a different identity. The owner never sees its deposits.",
          "Bind counter to owner. Verify that a deposit from zero changes the owner’s observed balance.","Draw one box per new Wallet. Which box receives deposit?"),
        multiple: diagnose("Two interacting defects","The constructor loses the opening value. A separate copy also hides all later deposits. Repairing either alone still fails the main case.",
          "Qualify this.balance in Wallet, then share owner in WalletSession. Check run(4) and run(0, 3) separately before the combined case.","Probe a positive opening alone, then one deposit from zero. Does one explanation cover both?")
      },
      clean:"The constructor writes this.balance, and counter and owner identify the same wallet.",
      probe:"Check run(4) and run(0, 3) independently.",
      question:"An excess deposit could be clipped, rejected entirely or refused with an exception. The invariant alone does not select a policy.",
      policy:`Ask what to do with run(${cap-1}, 3). The sample code accepts one credit. Confirm that policy before specifying a regression test.`,
      clue:"What is the difference between a maximum balance and a policy for excess deposits?",
      docIssue:"The run comment promises the opening balance. The requirement and code both include deposits.",
      docFix:"Document the final balance and clipping rule. Check a positive deposit and a saturated wallet.",
      change:{prompt:"Add a public withdraw(int amount) operation that rejects negative amounts and overdrafts with IllegalArgumentException. Preserve existing deposit behaviour.",
        rubric:["Withdraw the whole balance and observe zero through an alias.","Reject an overdraft and confirm no state changed.","Keep the field private and rerun the deposit cases."]},
      design:`Keep balance private so callers cannot bypass validation. A public deposit can enforce the invariant, and a test can observe balance() without exposing internal steps. ${layer ? "Clerk currently forwards one call. Inline it unless a distinct responsibility is expected." : steps ? "Desk keeps a final reference. That prevents reassignment but still permits deposits." : "A same-named parameter is safe when this.balance identifies the field."}`
    };
  }

  function dispatch({x,depth,size,incomplete}) {
    const target=4+x%13, bonus=1+(x>>>11)%8;
    const delegated=depth>1, relay=depth>2;
    const hits=Array.from({length:size},(_,i)=>target+1+((x>>>(12+4*i))%5));
    function render(f) {
      const event=`        ${delegated?"publish()":"listener.changed(total)"};`;
      const apply="        total += policy.points(hit);";
      const src={
        "Match.java":`public final class Match {
    /** Return the ${f.docs ? "number of hits processed" : "final displayed score"}. */
    public static int run(int... hits) {
        Display display = new Display();
        Policy policy = new BonusPolicy();
        Board board = new Board(policy, ${relay ? "new Relay(display)" : "display"});
        for (int hit : hits) {
            board.record(hit);
        }
        return display.score();
    }
}
`,
        "Board.java":`final class Board {
    private final Policy policy;
    private final Listener listener;
    private int total;

    Board(Policy policy, Listener listener) {
        this.policy = policy;
        this.listener = listener;
    }

    void record(int hit) {
        if (hit < 0 || hit > 100) {
            throw new IllegalArgumentException();
        }
${f.stale ? event+"\n"+apply : apply+"\n"+event}
    }
${delegated ? `
    private void publish() {
        listener.changed(total);
    }
` : ""}}
`,
        "Policy.java":`class Policy {
    public int points(int hit) {
        return hit;
    }
}
`,
        "BonusPolicy.java":`final class BonusPolicy extends Policy {
${f.overload ? "" : "    @Override\n"}    public int points(${f.overload?"Integer":"int"} hit) {
        return hit >= ${target} ? hit + ${bonus} : hit;
    }
}
`,
        "Listener.java":`interface Listener {
    void changed(int score);
}
`,
        "Display.java":`final class Display implements Listener {
    private int shown;

    @Override
    public void changed(int score) { shown = score; }

    int score() { return shown; }
}
`
      };
      if (relay) src["Relay.java"]=`final class Relay implements Listener {
    private final Listener next;
    Relay(Listener next) { this.next = next; }

    @Override
    public void changed(int score) { next.changed(score); }
}
`;
      return src;
    }
    function simulate(hits,f) {
      const top=["Match.run"],record=top.concat("Board.record");
      const stack=record.concat(delegated?["Board.publish"]:[],relay?["Relay.changed"]:[],"Display.changed");
      let total=0,shown=0;
      const trace=[frame("Connect board to display",top,{policy:"BonusPolicy",total,shown})];
      function notify() {
        shown=total;
        trace.push(frame("Notify display",stack,{total,shown}));
      }
      for (const hit of hits) {
        if (hit<0||hit>100) return {value:"IllegalArgumentException",trace};
        if (f.stale) notify();
        const points=f.overload || hit<target ? hit : hit+bonus;
        trace.push(frame("Resolve points(int)",record.concat(f.overload?"Policy.points":"BonusPolicy.points"),{hit,points}));
        total+=points;
        trace.push(frame("Update total",record,{total,shown}));
        if (!f.stale) notify();
      }
      trace.push(frame("Return display score",top,{result:shown}));
      return {trace,value:shown};
    }
    const rows=[
      [hits,"A scoring hit exposes both dispatch and timing."],
      [[target-1],"A non-bonus hit isolates notification timing."],
      [[target+1,0],"The final zero separates dispatch from delayed notifications."],
      [[],"No events leaves the initial display intact."],
      [[-1],"Reject negative hits."],[[100],"Include the upper limit."],[[101],"Reject values above the maximum."]
    ];
    if (!incomplete) rows.push([[target],"Equality earns the bonus."]);
    const relations=[edge("Match","Board","creates"),edge("Match","BonusPolicy","creates"),edge("Match","Display","creates"),
      edge("Board","Policy","references"),edge("Board","Listener","notifies"),edge("BonusPolicy","Policy","extends"),edge("Display","Listener","implements")];
    if (relay) relations.push(edge("Match","Relay","creates"),edge("Relay","Listener","implements"),edge("Relay","Listener","references"));
    return {
      name:"Match",render,simulate,rows,relations,
      oracle:hs=>hs.some(v=>v<0||v>100) ? "IllegalArgumentException" :
        hs.reduce((a,b)=>a+b,0)+hs.filter(v=>v>=target).length*bonus,
      suite:suite("Match"),call:hs=>`Match.run(${hs.join(", ")})`,
      summary:"A match controller selects a scoring policy. A board notifies a display after each hit.",
      spec:`Use a non-null array with at most 100 hits. Starting at zero, add each hit (0 through 100) plus ${bonus} bonus points ${incomplete ? "when it qualifies. Hits above "+target+" qualify and hits below it do not" : "if the hit is at least "+target}. Throw IllegalArgumentException for a hit outside the range. Notify the listener once with each updated total. Return the final displayed score.`,
      plan:["Wire a BonusPolicy and a display to the board.","Reject invalid hits before updating. Resolve points through Policy.","Notify after each update. Return the value observed by Display."],
      completion:blank("BonusPolicy.java","int hit","Use the exact primitive parameter type of the parent method to override it. Boxing does not repair a changed signature.",["final int hit"]),
      issues:{
        overload:diagnose("Overload instead of override","BonusPolicy.points(Integer) has a different signature. Calling points(int) through Policy resolves to the inherited base implementation.",
          "Use points(int hit) with @Override. Verify a hit exactly at the threshold.","Compare the parameter types of both points methods. Would @Override compile?"),
        stale:diagnose("Stale notification","The board publishes the old total. Even a single positive hit below the threshold leaves the display at zero.",
          "Publish after updating total. Verify each event with a listener that records the sequence.","What does Display receive when the first hit arrives?"),
        multiple:diagnose("Two interacting defects","The base policy computes raw hits and the display lags one event. With one hit the stale display hides the lost bonus.",
          `Move the notification after the update and override points(int). Compare run(1) and run(${target+1}, 0) before rerunning the full case.`,
          "Use a small hit alone, then a bonus hit followed by zero. Which symptom persists in each?")
      },
      clean:"Dynamic dispatch reaches the int override. The listener observes the total after addition.",
      probe:"Use a recording Listener to inspect intermediate totals as well as the final display.",
      question:`The requirement never says whether exactly ${target} qualifies. Different implementations can agree on all other inputs.`,
      policy:`Ask whether run(${target}) should return ${target} or ${target+bonus}. The sample includes equality. Add an equality test after confirmation.`,
      clue:"Which value is neither above nor below the cutoff?",
      docIssue:"The comment promises an event count. The requirement asks for the displayed points, including bonuses.",
      docFix:"Describe the final displayed score. A single high hit distinguishes count from points.",
      change:{prompt:"Add a second listener that records every displayed total without changing the point policy. Keep the original display working.",
        rubric:["Both observers receive identical sequences after each update.","No observer is notified for an invalid hit.","Board can accept the new listener without depending on its concrete class."]},
      design:"Board depends on Listener, so tests can pass a recording implementation. Its callback must stay public to implement the interface. Keep publication details private. A subclass can override an inherited public points(int) but cannot weaken its access. A private parent method would not be inherited. Prefer a policy interface if no base behaviour needs reuse."
    };
  }

  function readings({x,depth,size,incomplete}) {
    const cutoff=5+x%25,low=cutoff-1,high=cutoff+1;
    const more=Array.from({length:size},(_,i)=>String(high+(x>>>(10+i*3))%9));
    const helper=depth>1, external=depth>2;
    const name=external ? "Threshold" : "SensorLog";
    const rows=[
      [[String(cutoff),"",...more],"An exact match before a blank and a high value after it expose separate errors."],
      [[String(low)],"A value below the threshold contributes nothing."],
      [[String(cutoff)],"Equality alone tests the comparison."],
      [["  "+high+"  "],"Surrounding spaces are ignored."],
      [[],"An empty file has no qualifying records."],
      [["bad"],"A malformed number must be reported as an I/O error."],
      [["2147483648"],"An integer outside the int range is malformed."]
    ];
    if (!incomplete) rows.push([["",String(high)],"A leading blank is not the end of the file."], [["","bad"],"A blank must not hide an invalid number."]);
    else rows[0]=[[String(cutoff),...more],"Valid records include equality and values above the cutoff."];
    function render(f) {
      const condition=`value ${f.cutoff?">":">="} ${cutoff}`;
      const predicate=`    ${external?"":"private "}static boolean accepts(int value) {
        return ${condition};
    }
`;
      const src={"SensorLog.java":`import java.io.*;
import java.nio.file.*;

public final class SensorLog {
    /** Count readings ${f.docs ? "strictly above" : "at or above"} ${cutoff}. */
    public static int run(Path path) throws IOException {
        int count = 0;
        try (BufferedReader input = Files.newBufferedReader(path)) {
            String line;
            while ((line = input.readLine()) != null) {
                String raw = line.trim();
                if (raw.isEmpty()) ${f.stop ? "break" : "continue"};
                int value = ReadingParser.parse(raw);
                if (${helper?(external?"Threshold.":"")+"accepts(value)":condition}) {
                    count++;
                }
            }
        }
        return count;
    }
${helper && !external?"\n"+predicate:""}}
`};
      src["ReadingParser.java"]=`import java.io.IOException;

final class ReadingParser {
    static int parse(String raw) throws IOException {
        try {
            return Integer.parseInt(raw);
        } catch (NumberFormatException ex) {
            throw new IOException("Invalid reading", ex);
        }
    }
}
`;
      if (external) src["Threshold.java"]=`final class Threshold {
${predicate}}
`;
      return src;
    }
    function simulate(lines,f) {
      const root=["SensorLog.run"],trace=[];
      let count=0;
      trace.push(frame("Open reader",root,{count}));
      for (let i=0;i<lines.length;i++) {
        const raw=lines[i].trim(),line=i+1;
        if (!raw) {
          trace.push(frame(f.stop?"Exit at blank":"Skip blank",root,{line,raw:"\"\"",count}));
          if (f.stop) break;
          continue;
        }
        const value=Number(raw);
        if (!Number.isInteger(value)||value>2147483647||value< -2147483648) return {trace,value:"IOException"};
        trace.push(frame("Parse signed integer",root.concat("ReadingParser.parse"),{raw,value}));
        const accepted=f.cutoff?value>cutoff:value>=cutoff;
        trace.push(frame("Check reading",helper?root.concat(name+".accepts"):root,{line,value,accepted}));
        if (accepted) count++;
        trace.push(frame("After record",root,{line,count}));
      }
      trace.push(frame("Close reader and return",root,{result:count}));
      return {trace,value:count};
    }
    return {
      name:"SensorLog",render,simulate,rows,
      relations:[edge("SensorLog","ReadingParser","uses"),edge("SensorLog","Files","uses"),edge("SensorLog","BufferedReader","closes"),...(external?[edge("SensorLog","Threshold","uses")]:[])],
      oracle:lines=>{
        const xs=lines.map(v=>v.trim()).filter(Boolean);
        if (xs.some(s=>!/^[-+]?\d+$/.test(s)||BigInt(s)< -2147483648n||BigInt(s)>2147483647n)) return "IOException";
        return xs.filter(v=>BigInt(v)>=BigInt(cutoff)).length;
      },
      call:lines=>`SensorLog.run(path) with UTF-8 text ${JSON.stringify(lines.join("\n"))}`,
      suite:suite("SensorLog",true),
      summary:"A file importer reads sensor measurements and reports the number meeting a threshold.",
      spec:`For a non-null Path to a UTF-8 file of at most 10,000 lines, count readings at least ${cutoff}. Apply String.trim() to each line. Each nonblank result must be a signed decimal int accepted by Integer.parseInt. ${incomplete?"":"Skip blank lines. "}Report an invalid nonblank number or file error as IOException. Close the reader on every exit. In examples, \\n separates lines.`,
      plan:["Open the file with try-with-resources.","Read to EOF. Trim each record. Have ReadingParser translate bad numbers to IOException.","Count readings that meet the inclusive cutoff."],
      completion:blank(name+".java",`value >= ${cutoff}`,"The threshold itself counts. Compare the neighbouring readings as well.",[`${cutoff} <= value`,`value > ${low}`]),
      issues:{
        cutoff:diagnose("Exclusive cutoff",`A strict comparison excludes a reading equal to ${cutoff}. Other values still behave correctly.`,
          "Use >= and add checks immediately below, at and above the cutoff.","Try a file containing only the threshold."),
        stop:diagnose("Premature end of file","break stops all processing at the first blank. A blank record is different from a null result from readLine().",
          "Use continue for blank records. Also verify that a later malformed record raises IOException.","Put one high reading after a leading blank. Does the parser reach it?"),
        multiple:diagnose("Two interacting defects","The strict comparison discards an exact match. The early break also hides every later record, including any further threshold matches.",
          "Include equality and skip blanks with continue. Test a lone threshold and a blank followed by a high reading separately.",
          "Remove the blank first. Then replace the exact match with a larger value. Does either edit alone restore all matches?")
      },
      clean:"The loop stops at EOF, includes equality and closes the reader even after a bad record.",
      probe:"Put malformed input after a blank line and check for IOException.",
      question:"The specification does not define whether a blank record is ignored or causes an error. Both choices fit the examples.",
      policy:"Ask how the system should process a blank before a valid reading. The sample skips it. Record the decision and then add the matching test.",
      clue:"Compare the treatment of an empty file, an empty line and malformed text.",
      docIssue:"The comment excludes equality. The requirement and implementation include the threshold.",
      docFix:"Document the inclusive cutoff and test a file containing exactly that value.",
      change:{prompt:"Report the one-based physical line number of a malformed reading in the IOException message. Keep its cause and preserve valid counts.",
        rubric:["A malformed first line reports line 1.","An invalid record after a valid line and a blank reports line 3 when blanks are skipped.","Retain NumberFormatException as the cause and close the reader on failure."]},
      design:"Keep file ownership in the importer. The parser converts text and translates failures without knowing the threshold. A separate threshold policy helps when multiple importers share the rule. For one fixed comparison, a private helper keeps the API small. Testing through a temporary file also exercises parsing, cleanup and error translation."
    };
  }
  return {families,make};
});
