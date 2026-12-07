'use strict';

const systemsGuide = {
  outcomes: {
    representation: ['Data representation and assembly', 'Describe how characters, strings, records and arrays are represented internally.'],
    conversion: ['Data representation and assembly', 'Convert numerical data from one format to another.'],
    instructions: ['Data representation and assembly', 'Explain instruction formats, including operand counts and variable-length versus fixed-length encodings.'],
    calls: ['Data representation and assembly', 'Explain how subroutine calls work at the assembly level.'],
    constructs: ['Data representation and assembly', 'Show how high-level programming constructs are implemented at the machine level.'],
    build: ['C programming', 'Explain preprocessing, compilation, assembly and linking in the C build cycle.'],
    pointers: ['C programming', 'Use C pointers and manage memory.'],
    errors: ['C programming', 'Describe kinds of software errors and identify their causes.'],
    program: ['C programming', 'Write a C program of moderate complexity from a problem specification.'],
    debugger: ['C programming', 'Use a debugger to inspect and debug an executable program.'],
    profile: ['Low-level systems', 'Use software tools to profile and measure program performance.'],
    memory: ['Low-level systems', 'Describe the structure and types of memory inside a computer.'],
    io: ['Low-level systems', 'Explain interrupts and I/O operations.'],
    processes: ['Low-level systems', 'Explain processes, system calls and process control.']
  },
  sections: [
    {
      question: 'Which statement changes the value you are following?',
      overview: 'A C program changes state one statement at a time. Start with a named object, then follow a branch, a loop and a function call. Writing down each change gives you a prediction you can check in a debugger.',
      targets: [
        ['Predict the values of two variables after a copy and a later assignment.', 'objects', 'program'],
        ['Trace a branch or loop, including a loop whose body runs zero times.', 'loops', 'errors'],
        ['Distinguish stored data, interpretation and display format.', 'byte-meaning', 'representation'],
        ['Use a debugger to compare a caller’s variable with a function’s local parameter.', 'functions', 'debugger']
      ],
      tryIt: {
        lesson: 'functions',
        title: 'Watch an argument become a local variable',
        description: 'Save this small program as call.c. Predict v inside plus_one and x back in main. Build with debug symbols, then stop the executable inside the function.',
        code: '#include <stdio.h>\n\nint plus_one(int v) {\n    v = v + 1;\n    return v;\n}\n\nint main(void) {\n    int x = 6;\n    int y = plus_one(x);\n    printf("%d %d\\n", x, y);\n    return 0;\n}',
        commands: 'gcc -std=c99 -Wall -Wextra -g -O0 call.c -o call\ngdb ./call',
        steps: ['In GDB, enter break plus_one and then run. Use print v to inspect the incoming 6.', 'Enter next and print v. The assignment has changed the local value to 7. Use backtrace to see plus_one and its caller.', 'Enter finish, then print x in main. It is still 6. Enter continue to see the program print 6 7.']
      }
    },
    {
      question: 'When two expressions use the same address, whose data changes?',
      overview: 'A buffer can have several names and still hold just one sequence of bytes. Follow an address from a pointer into an array, then apply the same reasoning to C strings and repeated input. The final example keeps earlier lines while the input buffer is reused.',
      targets: [
        ['Draw which objects two pointers refer to before and after rebinding one pointer.', 'aliases', 'pointers'],
        ['Locate the terminating zero byte and distinguish string length from array capacity.', 'strings', 'representation'],
        ['Recognize when a one-past pointer is legal to form and unsafe to dereference.', 'bounds', 'errors'],
        ['Decide when a line reader needs a separate copy that survives its next read.', 'line-buffer', 'program']
      ]
    },
    {
      question: 'How can the same five bits describe both 17 and −15?',
      overview: 'A bit pattern acquires a numerical value when you specify its width and interpretation. Read the pattern first, then follow what C does to its type before arithmetic or comparison. This explains why a perfectly ordinary-looking comparison can take a surprising branch.',
      targets: [
        ['Read the same fixed-width pattern as hexadecimal, unsigned decimal and two’s complement.', 'signed', 'conversion'],
        ['Predict which high bits appear or disappear during widening and narrowing.', 'convert', 'conversion'],
        ['Determine the type used by a comparison and trace a size_t loop on an empty input.', 'unsigned-loop', 'errors']
      ]
    },
    {
      question: 'How do you decode a field that starts in one byte and ends in the next?',
      overview: 'A packed record gives meaning to selected bits inside a byte stream. First isolate one bit without changing its neighbours. Then use a cursor to assemble a complete field, interpret its sign and find the beginning of the next record.',
      targets: [
        ['Construct a mask and predict the byte after setting, clearing or toggling a bit.', 'modify', 'conversion'],
        ['Convert a stream position into a byte index and a shift under either bit-numbering convention.', 'bit-order', 'conversion'],
        ['Trace a length-prefixed decoder across a byte boundary and stop at the terminator.', 'length-field', 'program']
      ]
    },
    {
      question: 'Who owns each node, and which pointers must change when the list changes?',
      overview: 'A linked structure is a collection of separate objects kept together by addresses. Trace each allocation and link through insertion, removal and cleanup. Then use those rules to write a program that keeps distinct input lines in their original order.',
      targets: [
        ['Calculate an allocation size from the pointed-to type and identify when the object’s lifetime ends.', 'allocate', 'pointers'],
        ['Trace the A3 iterator’s cursor and last-returned node.', 'iterator-cursor', 'pointers'],
        ['Trace a removal and check head, tail and both neighbours, including a one-node list.', 'unlink', 'pointers'],
        ['Implement, test and clean up a distinct-line filter from an input/output specification.', 'list-rmdup', 'program'],
        ['Explain how retaining an address after free can produce an invalid access.', 'ownership', 'errors']
      ],
      tryIt: {
        lesson: 'list-rmdup',
        title: 'Build a distinct-line filter',
        description: 'Write a C99 program named distinct that reads standard input and prints each distinct line once, in order of first appearance. Treat the newline as part of the input. For this exercise, each line fits in a 256-byte input buffer. Store one owned copy per distinct line in a linked list.',
        commands: "gcc -std=c99 -g -Wall -Wextra distinct.c -o distinct\nprintf 'elm\\nash\\nelm\\n' | ./distinct\nprintf '' | ./distinct",
        steps: ['For each successful fgets, scan the saved strings with strcmp. For a new string, allocate a node and storage for its bytes and terminator. Check both allocations before linking it.', 'Use a tail pointer to preserve input order. Release all owned storage on normal exit and on allocation failure, including a partly built node.', 'The first test prints elm and ash on separate lines. The empty input prints nothing. Add tests with a single blank line, adjacent repeats and a duplicate separated by two other lines.']
      }
    },
    {
      question: 'Which build step can explain the error you are seeing?',
      overview: 'A multi-file C program has an interface shared by its callers and definitions supplied by its implementation. Follow a source file to an object file and then an executable. Use that path to decide which diagnostic to investigate and which targets need rebuilding after an edit.',
      targets: [
        ['Identify the input and output of preprocessing, compilation, assembly and linking.', 'build', 'build'],
        ['Distinguish a compiler diagnostic about a declaration from a linker error about a missing definition.', 'interface', 'errors'],
        ['Separate a module’s public handle from its private implementation.', 'handle', 'program'],
        ['Select a debugger or memory checker from a concrete symptom.', 'debug-tools', 'debugger'],
        ['Trace file open, read, end-of-file and error outcomes.', 'file-descriptor', 'io'],
        ['Determine which targets make must rebuild after a header changes.', 'make', 'build']
      ]
    },
    {
      question: 'How does a C expression become a sequence of register, flag and stack changes?',
      overview: 'Read a small x86-64 fragment by tracking its operands, the flags it observes and the next instruction address. Connect those observations to a C operation or function call. The examples use GNU AT&T syntax and the System V AMD64 calling convention used in the course.',
      targets: [
        ['Distinguish explicit and implicit operands and compare variable-length x86-64 encodings with a fixed-width instruction format.', 'operands', 'instructions'],
        ['Recover a condition or loop from its flag-setting instruction and branch.', 'flags', 'constructs'],
        ['Trace the stack pointer and return address through a call and return.', 'call', 'calls'],
        ['Explain how C and inline assembly agree on input, output and clobbered state.', 'inline', 'constructs']
      ]
    },
    {
      question: 'What C declaration could produce this address calculation?',
      overview: 'Use byte offsets to recover the shape of a C object. A contiguous matrix uses a row stride, a table of row pointers requires an extra load, and a record can have gaps for alignment. Once the layout is known, a short assembly sequence can reveal an operation on a linked node.',
      targets: [
        ['Recover the row width of a contiguous matrix from its address formula.', 'rows', 'representation'],
        ['Locate an element through a row-pointer table and identify the extra memory load.', 'row-pointers', 'pointers'],
        ['Place struct fields at aligned offsets and account for tail padding.', 'padding', 'representation'],
        ['Reconstruct a C pointer operation from loads, a null test and a store.', 'offset-list', 'constructs']
      ]
    },
    {
      question: 'Why can two loops doing the same arithmetic take different amounts of time?',
      overview: 'Start with the addresses a loop visits. Group them into blocks, determine where each block can go, and predict hits and misses. Use those predictions to interpret a measurement, keeping cycles per memory reference separate from cycles per instruction.',
      targets: [
        ['Describe how cache and main memory cooperate to satisfy a load.', 'hierarchy', 'memory'],
        ['Predict cache hits and evictions from a trace and the cache geometry.', 'ways', 'memory'],
        ['Use a profiling tool to compare traversal orders on the same workload.', 'locality', 'profile'],
        ['Interpret a measured or modelled cost using the correct units for AMAT and CPI.', 'cpi', 'profile']
      ],
      tryIt: {
        "lesson": "locality",
        "title": "Measure two walks through one matrix",
        "description": "Save this program as walk.c. Both modes initialize the same 4 MiB array and sum every element 40 times. Only the order of the reads changes. The volatile qualifier keeps the individual loads observable to the compiler for this experiment.",
        "code": "#include <stdint.h>\n#include <stdio.h>\n#include <string.h>\n\nenum { SIDE = 1024, PASSES = 40 };\nstatic volatile uint32_t grid[SIDE][SIDE];\n\nint main(int argc, char **argv) {\n    if (argc != 2 || (strcmp(argv[1], \"row\") && strcmp(argv[1], \"col\"))) {\n        fprintf(stderr, \"usage: %s row|col\\n\", argv[0]);\n        return 1;\n    }\n    int by_row = strcmp(argv[1], \"row\") == 0;\n    unsigned long long sum = 0;\n\n    for (int r = 0; r < SIDE; ++r)\n        for (int c = 0; c < SIDE; ++c)\n            grid[r][c] = (r + c) % 256;\n\n    for (int pass = 0; pass < PASSES; ++pass) {\n        if (by_row) {\n            for (int r = 0; r < SIDE; ++r)\n                for (int c = 0; c < SIDE; ++c)\n                    sum += grid[r][c];\n        } else {\n            for (int c = 0; c < SIDE; ++c)\n                for (int r = 0; r < SIDE; ++r)\n                    sum += grid[r][c];\n        }\n    }\n    printf(\"%llu\\n\", sum);\n    return 0;\n}",
        "commands": "gcc -std=c99 -O2 -g -Wall -Wextra -pedantic walk.c -o walk\ntime ./walk row\ntime ./walk col",
        "steps": [
          "Predict the stride before running the commands. Consecutive reads in row mode are 4 bytes apart within a row. Consecutive reads in col mode are 4,096 bytes apart within a column.",
          "Both modes should print 5347737600. Alternate the timed commands several times and record the elapsed (real) time for each run. Both times include initialization and startup. Compare typical runs with the same compiler flags and system load.",
          "On Linux with hardware counters available, run perf stat -r 5 -e cycles:u,instructions:u -- ./walk row, then repeat with col. Divide cycles by instructions for each mode. Elapsed time and CPI measure different things.",
          "To locate where user-mode cycles accumulate, run perf record -e cycles:u -- ./walk col, then perf report --stdio. The samples point to code worth inspecting. Predicting actual cache misses also requires the cache geometry and replacement behavior."
        ]
      }
    },
    {
      question: 'When a device needs attention, how does the running program get its registers back?',
      overview: 'Follow control from a running user process to a kernel handler and back. A device can interrupt ordinary execution, and a program can enter the kernel deliberately to request I/O. Saving the right execution state lets the kernel resume that process or choose a different runnable process.',
      targets: [
        ['Follow a device event through the interrupt controller and vector table to a handler.', 'interrupt-dispatch', 'io'],
        ['Distinguish an asynchronous timer or I/O interrupt from a synchronous system call.', 'timer-trap', 'io'],
        ['Explain how privilege protects device access and how a process requests kernel services.', 'process-privilege', 'processes'],
        ['Trace fork, exec and wait in a parent and child.', 'fork-exec', 'processes'],
        ['Use the lecture’s two-stack model to predict a process’s registers and next instruction on resumption.', 'context-return', 'processes']
      ]
    }
  ]
};
