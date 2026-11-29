package ua.kpi.resonance.media.format;

import java.nio.file.Path;

/**
 * Аудіофайл, який вміє «прийняти» відвідувача (елемент патерну Visitor).
 * Кожен формат є окремим типом, а метод {@code accept} викликає саме той
 * метод відвідувача, що відповідає цьому формату. Завдяки цьому операція
 * над файлом вибирається за його форматом без {@code instanceof} і
 * {@code switch}, а нові операції додаються без змін у класах форматів.
 */
public interface AudioFileElement {

    Path path();

    AudioFormat format();

    <R> R accept(AudioFileVisitor<R> visitor);
}
